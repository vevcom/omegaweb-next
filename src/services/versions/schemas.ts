import { z } from 'zod'

/** A version is named by its release tag, which also names its notes file, so it holds nothing a path reads. */
export const versionTagPattern = /^[A-Za-z0-9._-]+$/

const notesFilePattern = /^[A-Za-z0-9._-]+\.md$/

const repositoryUrlSchema = z.string().url().regex(/^https?:\/\//)

export const versionsFileSchema = z.object({
    repositoryUrl: repositoryUrlSchema,
    versions: z.array(z.object({
        version: z.string().regex(versionTagPattern),
        name: z.string(),
        releasedAt: z.string().datetime(),
        notesFile: z.string().regex(notesFilePattern),
        current: z.boolean(),
    })).refine(
        versions => versions.filter(version => version.current).length === 1,
        'Exactly one version is current',
    ),
})

/** What is read of the app's answer to which version it runs. */
export const servedVersionSchema = z.object({
    version: z.string(),
})

export const githubReleaseSchema = z.object({
    tag_name: z.string(),
    name: z.string().nullable(),
    body: z.string().nullable(),
    draft: z.boolean(),
    prerelease: z.boolean(),
    published_at: z.string().datetime().nullable(),
})

export const versionsDataFieldSchemas = z.object({
    repositoryUrl: repositoryUrlSchema,
    currentTag: z.string().regex(versionTagPattern, 'A tag holds only letters, digits, ".", "_" and "-"'),
    releases: z.array(githubReleaseSchema),
})

export const versionsParamsFieldSchemas = z.object({
    directory: z.string().min(1),
    version: z.string(),
})
