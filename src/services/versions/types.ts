import type { githubReleaseSchema } from './schemas'
import type { z } from 'zod'

export type GithubRelease = z.input<typeof githubReleaseSchema>

export type BakedVersion = {
    version: string,
    name: string,
    releasedAt: Date,
    current: boolean,
    notesFile: string,
}

export type BakedVersions = {
    repositoryUrl: string | null,
    versions: BakedVersion[],
}

export type VersionWithNotes = Omit<BakedVersion, 'notesFile'> & { notesHtml: string }
