import '@ow-server-only'
import { originAndHostOf } from '@/lib/originAndHostOf'

export const workerHeartbeat = {
    /** How often the workers say that they are alive. */
    intervalMs: 30 * 1000,
    /**
     * How long they may be silent before they are down. Their liveness probe in deploy/base/worker.yaml takes the file
     * for stale as soon, and restarts them after three failures in a row.
     */
    silentLimitMs: 2 * 60 * 1000,
} as const

/** What asks every entry without signing in. Left unset, nothing does. */
export const statusKey = process.env.STATUS_KEY || undefined

/**
 * The status page, as browsers reach it. It signs its visitors in through the provider, as a client named by its host,
 * see oidcService.ts. Left unset, it cannot.
 */
export const statusPage = originAndHostOf('STATUS_PAGE_URL')
