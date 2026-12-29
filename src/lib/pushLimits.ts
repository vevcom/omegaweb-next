/** The limits of a push to a browser and to a phone alike. A push service is a browser's, Apple's or Google's. */
export const pushLimits = {
    /** How long a push service holds on to a push for a device that is offline. */
    ttlSeconds: 24 * 60 * 60,
    /** How long a push service may stay silent before the push counts as failed. */
    timeoutMs: 10 * 1000,
    /** How many pushes are sent to one push service at the same time. */
    maxConcurrentPerService: 50,
} as const
