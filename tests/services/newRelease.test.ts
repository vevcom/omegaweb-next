import { createTestUser, readRootChannelId, subscribe } from 'tests/notificationSetup'
import { prisma } from '@/prisma-pn-client-instance'
import { newReleaseNotificationChannel } from '@/services/versions/newReleaseNotificationChannel'
import { versionsOperations } from '@/services/versions/operations'
import { workers } from '@/workers/definitions'
import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, test } from '@jest/globals'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let root: string

beforeAll(() => {
    Reflect.deleteProperty(process.env, 'NOTIFICATIONS_OFF')
})

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'new-release-'))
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

    jest.spyOn(newReleaseNotificationChannel.internal.createNotification, 'internalCall')
        .mockRejectedValueOnce(new Error('No notification'))
    await expect(announce()).rejects.toThrow()
    expect(await recorded()).toEqual(['v1'])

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

function announce() {
    return workers.newRelease.tick()
}

/**
 * As when the image of a release starts, `v2` being released the day after `v1`. Each has a directory of its own, since
 * a directory is read once.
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
}

async function recorded() {
    const versions = await prisma.announcedVersion.findMany({ orderBy: { version: 'asc' } })
    return versions.map(({ version }) => version)
}

async function announcedTitles() {
    const notifications = await prisma.notification.findMany({ orderBy: { id: 'asc' } })
    return notifications.map(({ title }) => title)
}
