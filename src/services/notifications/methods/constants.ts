import { userBasicSelection } from '@/services/users/constants'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import type { Prisma } from '@/prisma-generated-pn-types'

/**
 * Config for the weekly email digest (the `emailWeekly` notification method). Dispatching a
 * notification only queues it per recipient, and each user is sent theirs as one mail.
 */
export const weeklyDigest = {
    /** The day the digests go out, as a luxon weekday in Oslo time (1 = Monday, ..., 7 = Sunday). */
    osloWeekday: 1,
    subject: 'Ukentlig oppsummering fra Omegas nettsider',
    retryAfterMinutes: 60,
    /** By the newest in it. Later in the week the next one is near. */
    giveUpAfterDays: 3,
} as const

export const emailDispatch = {
    /**
     * Counted from when the last try began. A slow mail server can hold a try for longer, which is safe only because
     * there is one worker (deploy/base/worker.yaml).
     */
    retryAfterMinutes: 5,
    /**
     * From when the mail server first had some of the mails, or from when the notification was made while it has none.
     * Also when none of its mails can be made.
     */
    giveUpAfterHours: 24,
} as const

export const pushDispatch = {
    skipOlderThanHours: 24,
    /** How long a push service holds on to a push for a browser that is offline. */
    ttlSeconds: 24 * 60 * 60,
    /** How long a push service may stay silent before the push counts as failed. */
    timeoutMs: 10 * 1000,
    maxConcurrentPerService: 50,
    /** Push services refuse payloads over 4 kB, so longer messages are cut. */
    maxBodyLength: 300,
    retryAfterMinutes: 5,
} as const

export const feedDispatch = {
    retryAfterMinutes: 5,
} as const

/**
 * The server's key pair for signing pushes, known as VAPID keys. Browsers subscribe with the public
 * key, so replacing the pair cuts off every saved push subscription.
 */
export const vapid = {
    publicKey: process.env.VAPID_PUBLIC_KEY ?? '',
    privateKey: process.env.VAPID_PRIVATE_KEY ?? '',
}

/** Who push services may contact about the pushes: Omega's web committee. */
export const vapidSubject = () => `mailto:vevcom@${DomainContext.mailDomainOf(Site.root)}`

export const pushIsConfigured = Boolean(vapid.publicKey && vapid.privateKey)

export const pushRecipientIncluder = {
    user: {
        select: userBasicSelection,
    },
} as const satisfies Prisma.BrowserPushSubscriptionInclude
