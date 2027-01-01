import '@ow-server-only'
import { versionsContract, versionsInternalContract } from './contract'
import { versionsDirectory, versionsFileName } from './constants'
import { versionsFileSchema, versionTagPattern } from './schemas'
import { newReleaseNotificationChannel } from './newReleaseNotificationChannel'
import { versionRoutes } from '@/app/(omegaweb)/versions/routes'
import { Smorekopp } from '@/services/error'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { markdownToSafeHtml } from '@/lib/html/safeHtml'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { BakedVersion, BakedVersions, VersionWithNotes } from './types'
import type { Page } from '@/lib/paging/types'

const bake = defineSubOperation(versionsInternalContract.bake, {
    read: false,
    operation: async ({ params, data }) => {
        const releases = data.releases.filter(release => release.published_at !== null && (
            release.tag_name === data.currentTag
            || (!release.draft && !release.prerelease && versionTagPattern.test(release.tag_name))
        ))
        if (!releases.some(release => release.tag_name === data.currentTag)) {
            throw new Smorekopp('NOT FOUND', `No published release is tagged ${data.currentTag}`)
        }

        const versionsFile = versionsFileSchema.parse({
            repositoryUrl: data.repositoryUrl,
            versions: releases.map(release => ({
                version: release.tag_name,
                name: release.name || release.tag_name,
                releasedAt: release.published_at,
                notesFile: `${release.tag_name}.md`,
                current: release.tag_name === data.currentTag,
            })),
        })

        await mkdir(params.directory, { recursive: true })
        await Promise.all(releases.map(release => writeFile(
            join(params.directory, `${release.tag_name}.md`),
            (release.body ?? '').replaceAll('\r\n', '\n'),
        )))
        await writeFile(join(params.directory, versionsFileName), `${JSON.stringify(versionsFile, null, 4)}\n`)
        return versionsFile
    },
})

/**
 * Announces the version this image runs when it is newer than any that has run here, once however many times and
 * processes ask. The insert of a version another transaction is recording waits for that one. The very first and an
 * older one, as after a rollback, are only recorded.
 */
const announceCurrent = defineSubOperation(versionsInternalContract.announceCurrent, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma }) => {
        const current = await readCurrentVersion()
        if (!current) return

        const { version, name, releasedAt } = current
        const recorded = await prisma.announcedVersion.createMany({
            data: [{ version, releasedAt }],
            skipDuplicates: true,
        })
        if (recorded.count === 0) return
        const newestBefore = await prisma.announcedVersion.findFirst({
            where: { version: { not: version } },
            orderBy: { releasedAt: 'desc' },
        })
        if (!newestBefore || newestBefore.releasedAt >= releasedAt) return

        await newReleaseNotificationChannel.internal.createNotification.internalCall({
            prisma,
            data: {
                title: `Ny versjon: ${name}`,
                message: 'Nettsiden er oppdatert. Les hva som er nytt.',
                url: versionRoutes.page.hash(version).href,
            },
        })
    },
})

export const versionsOperations = {
    readCurrent: defineOperation(versionsContract.readCurrent, {
        read: true,
        operation: async () => {
            const current = await readCurrentVersion()
            return current ? { version: current.version, name: current.name, releasedAt: current.releasedAt } : null
        },
    }),
    readPage: defineOperation(versionsContract.readPage, {
        read: true,
        operation: async ({ params }): Promise<VersionWithNotes[]> => {
            const directory = versionsDirectory()
            const { versions } = await readVersions(directory)
            return Promise.all(versionsOfPage(versions, params.paging.page).map(async ({ notesFile, ...version }) => ({
                ...version,
                notesHtml: await markdownToSafeHtml(await readFile(join(directory, notesFile), 'utf8'), { gfm: true }),
            })))
        },
    }),
    readRepositoryUrl: defineOperation(versionsContract.readRepositoryUrl, {
        read: true,
        operation: async () => (await readVersions(versionsDirectory())).repositoryUrl,
    }),
    internal: {
        bake,
        announceCurrent,
    },
} as const

async function readCurrentVersion(): Promise<BakedVersion | undefined> {
    const { versions } = await readVersions(versionsDirectory())
    return versions.find(version => version.current)
}

/** A cursor that names no version gives nothing. */
function versionsOfPage(versions: BakedVersion[], { cursor, pageSize }: Page<number, { version: string }>) {
    if (!cursor) return versions.slice(0, pageSize)
    const last = versions.findIndex(({ version }) => version === cursor.version)
    return last === -1 ? [] : versions.slice(last + 1, last + 1 + pageSize)
}

const versionsOfDirectory = new Map<string, Promise<BakedVersions>>()

/** An image never changes its versions, so each directory is read once. */
function readVersions(directory: string): Promise<BakedVersions> {
    const cached = versionsOfDirectory.get(directory)
    if (cached) return cached
    const read = readVersionsFile(directory)
    versionsOfDirectory.set(directory, read)
    read.catch(() => versionsOfDirectory.delete(directory))
    return read
}

async function readVersionsFile(directory: string): Promise<BakedVersions> {
    const file = join(directory, versionsFileName)
    if (!existsSync(file)) return { repositoryUrl: null, versions: [] }

    const { repositoryUrl, versions } = versionsFileSchema.parse(JSON.parse(await readFile(file, 'utf8')))
    return {
        repositoryUrl,
        versions: versions
            .map(version => ({ ...version, releasedAt: new Date(version.releasedAt) }))
            .toSorted((first, second) => second.releasedAt.getTime() - first.releasedAt.getTime()),
    }
}
