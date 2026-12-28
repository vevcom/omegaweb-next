import '@ow-server-only'
import { processNextImage } from '@/services/images/subservice/processingQueue'
import {
    dispatchNextEmailNotification,
    dispatchNextFeedNotification,
    dispatchNextPushNotification,
    sendDueWeeklyDigests,
} from '@/services/notifications/methods/dispatchQueue'
import { pushIsConfigured } from '@/services/notifications/methods/constants'
import { cacheImageStore, originalImageStore } from '@/services/images/subservice/imageFiles'
import { ombulStore } from '@/services/ombul/store'
import { untrackedStoreFilesWorker } from '@/services/store/untrackedFiles'
import {
    cancelStaleLedgerTransactions,
    flagUnbalancedLedgerTransactions,
    reimburseUnclaimedPayments,
} from '@/services/ledger/sweeper'
import { runNextPaymentCompletionHook } from '@/services/ledger/transactions/paymentCompletionHooks'
import { syncMailServer } from '@/lib/mailServerSync/sync'
import { mailServerIsManaged } from '@/lib/mailServerSync/constants'
import { giveMissingVevenMailAddresses } from '@/services/users/missingVevenMailAddresses'
import { syncChat } from '@/lib/chatSync/sync'
import { chatIsManaged } from '@/lib/chatSync/constants'
import { requeueNextUnpaidRegistration } from '@/services/events/registration/requeueUnpaid'
import { removeExpiredLoginSessions } from '@/services/auth/loginSessions/expired'
import { forgetOldActs } from '@/services/retryGuard'
import logger from '@/lib/logger'
import type { Worker } from './types'

// Logged once, when the worker process loads its definitions.
if (!pushIsConfigured) {
    logger.warn('Notification worker will not push notifications, since the VAPID keys are not set')
}
if (!mailServerIsManaged) {
    logger.warn('Mail server sync will not run, since EMAIL_ADMIN_URL, EMAIL_ADMIN_USER and EMAIL_ADMIN_PASSWORD '
        + 'are not all set')
}
if (!chatIsManaged) {
    logger.warn('Chat sync will not run, since CHAT_HOMESERVER_URL, CHAT_SERVER_NAME, CHAT_AS_TOKEN, CHAT_MAS_URL and '
        + 'CHAT_MAS_CLIENT_SECRET are not all set')
}

/**
 * Every background worker, by the name `main.ts` takes it by. What each one does, in what order and
 * how often is decided here; running them is main.ts's job.
 */
export const workers = {
    /** Produces the resized variants of uploaded images, the jpeg among them. */
    images: {
        name: 'Image processing worker',
        // How long to wait before looking again once no image is waiting to be processed.
        intervalMs: 2 * 1000,
        tick: processNextImage,
    },

    /** Sends all notifications: immediate emails and pushes, the items of the feeds, and the weekly digest mails. */
    notifications: {
        name: 'Notification worker',
        // How long to wait before looking again once there is nothing to send. Also how soon a due
        // weekly digest goes out.
        intervalMs: 5 * 1000,
        // Immediate emails, pushes and feeds come first; the digest is only looked at once there are none
        // left to send. Each method fails on its own, so a mail server that is down does not hold
        // back the others.
        tick: async () => {
            const [emailed, pushed, fed] = await Promise.all([
                dispatchNextEmailNotification().catch((error: unknown) => {
                    logger.error(`Notification worker failed to dispatch an email: ${error}`)
                    return false
                }),
                dispatchNextPushNotification().catch((error: unknown) => {
                    logger.error(`Notification worker failed to dispatch a push: ${error}`)
                    return false
                }),
                dispatchNextFeedNotification().catch((error: unknown) => {
                    logger.error(`Notification worker failed to dispatch to the feeds: ${error}`)
                    return false
                }),
            ])
            if (emailed || pushed || fed) return true
            await sendDueWeeklyDigests()
            return false
        },
    },

    /** Runs what a domain does once a payment for it has succeeded, e.g. confirming a cabin booking. */
    paymentCompletion: {
        name: 'Payment completion worker',
        // How long to wait before looking again once no payment is waiting. Short, so a paid booking
        // is confirmed right away.
        intervalMs: 1000,
        tick: runNextPaymentCompletionHook,
    },

    /** Sends unpaid registrations past their deadline to the back of the waiting list, where the variant asks for it. */
    unpaidRegistrations: {
        name: 'Unpaid registration worker',
        intervalMs: 60 * 1000,
        tick: requeueNextUnpaidRegistration,
    },

    /**
     * The store's workers, one per purpose, each made by the implementStore of the service that owns
     * the purpose. It destroys the purpose's orphans, the files no row refers to, moves its files
     * to where the purpose wants them, and reports the files a row of another purpose refers to.
     */
    ombulStore: ombulStore.worker,
    originalImageStore: originalImageStore.worker,
    cacheImageStore: cacheImageStore.worker,

    /** Destroys what is in the store without a StoreFile row, which no purpose's worker sees. */
    untrackedStoreFiles: untrackedStoreFilesWorker,

    /**
     * The ledger sweeper, see ledger/sweeper.ts. Stale transactions go first, since settling one can
     * leave an unclaimed payment behind. One check failing does not keep the others from running.
     */
    ledger: {
        name: 'Ledger sweeper',
        intervalMs: 60 * 1000,
        tick: async () => {
            try {
                await cancelStaleLedgerTransactions()
            } catch (error) {
                logger.error(`Ledger sweeper failed to cancel stale transactions: ${error}`)
            }

            try {
                await reimburseUnclaimedPayments()
            } catch (error) {
                logger.error(`Ledger sweeper failed to reimburse unclaimed payments: ${error}`)
            }

            try {
                await flagUnbalancedLedgerTransactions()
            } catch (error) {
                logger.error(`Ledger sweeper failed to flag unbalanced transactions: ${error}`)
            }
        },
    },

    /** Forgets the acts the retry guard has kept for longer than a retry may come. */
    retryGuards: {
        name: 'Retry guard',
        intervalMs: 60 * 60 * 1000,
        tick: forgetOldActs,
    },

    /** Removes the login sessions that have run out. */
    loginSessions: {
        name: 'Login sessions',
        intervalMs: 60 * 60 * 1000,
        tick: removeExpiredLoginSessions,
    },

    /**
     * Keeps the mail server's domains, mailing lists and mailboxes in step with the addresses
     * of the aliases and the users here, see lib/mailServerSync/sync.ts. Does nothing while the
     * server is not managed.
     */
    mail: {
        name: 'Mail server sync',
        // How long a changed address, alias or membership takes to reach the mail server, at most.
        intervalMs: 60 * 1000,
        // The users without an address are given theirs first, so the server has a mailbox for each.
        tick: async () => {
            if (!mailServerIsManaged) return false
            await giveMissingVevenMailAddresses()
            return syncMailServer()
        },
    },

    /**
     * Keeps the accounts and the spaces of the chat's homeserver in step with the users and the
     * chat spaces here, see lib/chatSync/sync.ts. Does nothing while the homeserver is not managed.
     */
    chat: {
        name: 'Chat sync',
        // How long a changed name, space or membership takes to reach the chat, at most.
        intervalMs: 15 * 1000,
        tick: async () => {
            if (!chatIsManaged) return false
            await syncChat()
            return false
        },
    },
} as const satisfies Record<string, Worker>
