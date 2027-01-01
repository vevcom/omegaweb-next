import { resolve } from 'node:path'

export const versionsFileName = 'versions.json'

/** Where the app answers which version it runs, also for the host the worker knows it by, see src/proxy.ts. */
export const versionPath = '/api/version'

/**
 * How many answers in a row must be the version before it is announced. While old and new pods answer side by side each
 * ask may reach either, so with one of each a rollout stuck halfway is taken for a finished one in about one of a million
 * ticks of the worker.
 */
export const servedVersionAsks = 20

/** How long the site may take to answer once. */
export const servedVersionTimeoutMs = 1_000

export function versionsDirectory(): string {
    return process.env.VERSIONS_DIR ?? resolve(process.cwd(), 'versions')
}

/** The app as the worker reaches it, or null where no release is announced. */
export function appInternalUrl(): string | null {
    const url = process.env.APP_INTERNAL_URL
    if (!url) return null
    if (!/^https?:$/.test(URL.parse(url)?.protocol ?? '')) throw new Error(`APP_INTERNAL_URL is not an http url: ${url}`)
    return url
}
