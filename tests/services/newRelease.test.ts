import { createTestUser, readRootChannelId, subscribe } from 'tests/notificationSetup'
import { GET as getVersion } from '@/app/api/version/route'
import { proxy } from '@/proxy'
import { prisma } from '@/prisma-pn-client-instance'
import { newReleaseNotificationChannel } from '@/services/versions/newReleaseNotificationChannel'
import { appInternalUrl, servedVersionAsks } from '@/services/versions/constants'
import { versionsOperations } from '@/services/versions/operations'
import { workers } from '@/workers/definitions'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { NextRequest } from 'next/server'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ServerResponse } from 'node:http'

let root: string

/** Stands in for the app, and answers each ask as `answer` says, which `runImageOf` sets to a finished rollout. */
const site = { asks: 0, connections: 0, answer: serves('v1') }
const siteServer = createServer((_, response) => site.answer(response, ++site.asks))
    .on('connection', () => site.connections++)

beforeAll(async () => {
    Reflect.deleteProperty(process.env, 'NOTIFICATIONS_OFF')
    await new Promise<void>(resolve => siteServer.listen(0, '127.0.0.1', resolve))
})

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'new-release-'))
    process.env.APP_INTERNAL_URL = siteUrl()
})

afterEach(async () => {
    jest.restoreAllMocks()
    rmSync(root, { recursive: true, force: true })
    await prisma.notification.deleteMany()
    await prisma.announcedVersion.deleteMany()
    await prisma.user.deleteMany({ where: { username: { startsWith: 'test-' } } })
})

afterAll(() => {
    process.env.NOTIFICATIONS_OFF = 'true'
    siteServer.closeAllConnections()
    siteServer.close()
})

test('the first version ever is recorded and not announced', async () => {
    await runImageOf('v1')
    await announce()

    expect(await recorded()).toEqual(['v1'])
    expect(await announcedTitles()).toEqual([])
})

test('each later version is announced once, also when an older image runs again', async () => {
    for (const version of ['v1', 'v2', 'v2', 'v3', 'v2', 'v1', 'v3'] as const) {
        await runImageOf(version)
        await announce()
    }

    expect(await recorded()).toEqual(['v1', 'v2', 'v3'])
    expect(await announcedTitles()).toEqual(['Ny versjon: Release v2', 'Ny versjon: Release v3'])
})

test('a rollback to a version that never ran here is recorded and not announced', async () => {
    for (const version of ['v1', 'v3', 'v2', 'v4', 'v4'] as const) {
        await runImageOf(version)
        await announce()
    }

    expect(await recorded()).toEqual(['v1', 'v2', 'v3', 'v4'])
    expect(await announcedTitles()).toEqual(['Ny versjon: Release v3', 'Ny versjon: Release v4'])
})

test('of several workers at once exactly one announces', async () => {
    await runImageOf('v1')
    await Promise.all([announce(), announce(), announce()])
    expect(await announcedTitles()).toEqual([])

    for (const version of ['v2', 'v3', 'v4'] as const) {
        await runImageOf(version)
        await Promise.all([announce(), announce(), announce()])
    }
    expect(await announcedTitles()).toEqual(['v2', 'v3', 'v4'].map(version => `Ny versjon: Release ${version}`))
})

test('a version whose notification could not be made is announced by a later tick', async () => {
    await runImageOf('v1')
    await announce()
    await runImageOf('v2')

    const { internalCall } = newReleaseNotificationChannel.internal.createNotification
    jest.spyOn(newReleaseNotificationChannel.internal.createNotification, 'internalCall')
        .mockImplementationOnce(async args => {
            await internalCall(args)
            throw new Error('Failed after the notification was made')
        })
    await expect(announce()).rejects.toThrow()
    expect(await recorded()).toEqual(['v1'])
    expect(await announcedTitles()).toEqual([])

    await announce()
    expect(await announcedTitles()).toEqual(['Ny versjon: Release v2'])
})

test('an image with no versions baked announces and records nothing', async () => {
    process.env.VERSIONS_DIR = join(root, 'missing')
    await announce()

    expect(await recorded()).toEqual([])
    expect(await announcedTitles()).toEqual([])
})

test('the notification links to the version and reaches the feed of every subscriber', async () => {
    const rootChannelId = await readRootChannelId()
    const users = [await createTestUser('test-one'), await createTestUser('test-two')]
    await Promise.all(users.map(user => subscribe(user.id, rootChannelId, { feed: true })))
    await runImageOf('v1')
    await announce()
    await runImageOf('v2')
    await announce()
    await workers.notificationFeeds.tick()

    const notification = await prisma.notification.findFirstOrThrow({
        include: { channel: true, feedItems: { orderBy: { userId: 'asc' } } },
    })
    expect(notification).toMatchObject({ url: '/versions#v2', channel: { special: 'NEW_RELEASE' } })
    expect(notification.feedItems.map(item => item.userId)).toEqual(users.map(user => user.id))
})

describe('a version the site does not serve yet', () => {
    beforeEach(async () => {
        await runImageOf('v1')
        await announce()
        await runImageOf('v2')
    })

    test.each<[string, SiteAnswer]>([
        ['another version', serves('v1')],
        ['the version and another by turns', (response, ask) => serves(ask % 2 ? 'v2' : 'v1')(response, ask)],
        ['another version at the last ask', (response, ask) => serves(ask < servedVersionAsks ? 'v2' : 'v1')(response, ask)],
        ['no version', response => response.end('null')],
        ['a page that is not found', response => response.writeHead(404).end('Not found')],
        ['an error that names the version', (response, ask) => serves('v2')(response.writeHead(500), ask)],
        ['a redirect to where the version is served', (response, ask) => (
            ask === 1 ? response.writeHead(307, { location: '/' }).end() : serves('v2')(response, ask)
        )],
        ['nothing, and closes the connection', response => response.destroy()],
        ['nothing in time', () => undefined],
    ])('is not announced or recorded while the site answers %s, and is once it serves it', async (_, answer) => {
        site.answer = answer
        await announce()
        expect(site.asks).toBeGreaterThan(0)
        expect(await recorded()).toEqual(['v1'])
        expect(await announcedTitles()).toEqual([])

        site.answer = serves('v2')
        await announce()
        await announce()
        expect(await recorded()).toEqual(['v1', 'v2'])
        expect(await announcedTitles()).toEqual(['Ny versjon: Release v2'])
    })

    test('is not asked for, announced or recorded without the address of the app', async () => {
        Reflect.deleteProperty(process.env, 'APP_INTERNAL_URL')
        await announce()
        expect(site.asks).toBe(0)
        expect(await recorded()).toEqual(['v1'])
        expect(await announcedTitles()).toEqual([])
    })
})

test.each(['omegaweb-next', 'omegaweb-next:80'])('an address that is no http url, as %s, is refused', async address => {
    await runImageOf('v1')
    process.env.APP_INTERNAL_URL = address
    await expect(announce()).rejects.toThrow()
    expect(() => appInternalUrl()).toThrow('APP_INTERNAL_URL')
})

test('each ask is a connection of its own, and a version that is recorded is not asked for again', async () => {
    await runImageOf('v1')
    await announce()
    await announce()
    expect(site).toMatchObject({ asks: servedVersionAsks, connections: servedVersionAsks })
})

test('the app answers the version of its image, also for the host the worker knows it by', async () => {
    await runImageOf('v2')
    const url = 'http://omegaweb-next/api/version'
    expect(proxy(new NextRequest(url, { headers: { host: 'omegaweb-next' } })).status).toBe(200)
    expect(await (await getVersion(new Request(url))).json()).toMatchObject({ version: 'v2' })
})

function announce() {
    return workers.newRelease.tick()
}

/**
 * As when the image of a release has been rolled out, `v2` being released the day after `v1`. Each has a directory of
 * its own, since a directory is read once.
 */
async function runImageOf(version: `v${number}`) {
    const directory = mkdtempSync(join(root, 'image-'))
    await versionsOperations.internal.bake.internalCall({
        params: { directory },
        data: {
            repositoryUrl: 'https://github.com/vevcom/omegaweb-next',
            currentTag: version,
            releases: [{
                tag_name: version,
                name: `Release ${version}`,
                body: '',
                draft: false,
                prerelease: false,
                published_at: `2026-11-0${version.slice(1)}T10:00:00Z`,
            }],
        },
    })
    process.env.VERSIONS_DIR = directory
    Object.assign(site, { asks: 0, connections: 0, answer: serves(version) })
}

type SiteAnswer = (response: ServerResponse, ask: number) => unknown

function serves(version: string): SiteAnswer {
    return response => response.end(JSON.stringify({ version }))
}

function siteUrl() {
    const address = siteServer.address()
    if (!address || typeof address === 'string') throw new Error('The stand-in for the site does not listen on a port')
    return `http://127.0.0.1:${address.port}`
}

async function recorded() {
    const versions = await prisma.announcedVersion.findMany({ orderBy: { version: 'asc' } })
    return versions.map(({ version }) => version)
}

async function announcedTitles() {
    const notifications = await prisma.notification.findMany({ orderBy: { id: 'asc' } })
    return notifications.map(({ title }) => title)
}
