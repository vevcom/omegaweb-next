import '@ow-server-only'
import { processNextImage } from '@/services/images/subservice/processingQueue'
import { dispatchNext, sendDueWeeklyDigests } from '@/services/notifications/methods/dispatchQueue'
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
import { appInternalUrl } from '@/services/versions/constants'
import { versionsOperations } from '@/services/versions/operations'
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
if (!appInternalUrl()) {
    logger.warn('New release worker will not announce releases, since APP_INTERNAL_URL is not set')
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

    /** Sends the immediate emails of notifications, and the weekly digests once there are none of those left. */
    notificationMails: {
        name: 'Notification mail worker',
        // How long to wait before looking again once there is nothing to send. Also how soon a due
        // weekly digest goes out.
        intervalMs: 5 * 1000,
        tick: async () => {
            if (await dispatchNextOrLog('email')) return true
            await sendDueWeeklyDigests()
            return false
        },
    },

    /** Pushes notifications to browsers. A worker of its own, so a slow mail server does not hold the pushes back. */
    notificationPushes: {
        name: 'Notification push worker',
        intervalMs: 5 * 1000,
        tick: () => dispatchNextOrLog('push'),
    },

    /** Puts notifications in the feeds of their recipients. A worker of its own, as that of the pushes. */
    notificationFeeds: {
        name: 'Notification feed worker',
        intervalMs: 5 * 1000,
        tick: () => dispatchNextOrLog('feed'),
    },

    /** Announces the release this image was built for, once the site serves it for the first time. */
    newRelease: {
        name: 'New release worker',
        // How long after the rollout the release is announced, at most. Once it is, a tick finds nothing more to do.
        intervalMs: 5 * 60 * 1000,
        tick: () => versionsOperations.internal.announceCurrent.internalCall({}),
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

async function dispatchNextOrLog(name: Parameters<typeof dispatchNext>[0]) {
    try {
        return await dispatchNext(name)
    } catch (error) {
        logger.error(`Notification worker failed to dispatch a notification by ${name}: ${error}`)
        return false
    }
}
