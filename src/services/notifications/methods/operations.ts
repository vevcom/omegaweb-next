import '@ow-server-only'
import { forgetProgress, sendNotificationEmails } from './dispatch'
import { sendNotificationPushes } from './dispatchPush'
import { pushRecipientIncluder, weeklyDigest } from './constants'
import { sendWeeklyDigest } from './dispatchWeekly'
import { notificationDispatchIncluder, readForDispatch, recipientsWhere } from './recipients'
import { notificationMethodInternalContract } from './contract'
import { mailSending } from '@/services/mail/send/constants'
import logger from '@/lib/logger'
import { userBasicSelection } from '@/services/users/constants'
import { permissionOperations } from '@/services/permissions/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import { readChannelAccess } from '@/services/notifications/channels/access'
import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'
import type { DigestTry, DispatchOutcome, WeeklyDigest } from './types'

/**
 * From when the digest of a user is tried again, by their id, when the mail server has not taken it. The
 * outbox holds no such time, so a worker that is started again tries once more than it would have.
 */
const digestRetryFrom = new Map<number, number>()

export const notificationMethodOperations = {
    /**
     * The caller is responsible for claiming the notification first, so two workers never dispatch the same one.
     */
    dispatchEmail: defineSubOperation(notificationMethodInternalContract.dispatchEmail, {
        read: false,
        operation: async ({ prisma, params }): Promise<DispatchOutcome> => {
            const { notification, recipients } = await readForDispatch(prisma, params.notificationId, 'email')
            const users = await prisma.user.findMany({
                where: recipients,
                select: { ...userBasicSelection, email: true },
            })

            const outcome = await sendNotificationEmails(notification, users)
            if (outcome.state === 'OVER') {
                await prisma.notification.update({
                    where: { id: notification.id },
                    data: { emailDispatchedAt: new Date() },
                })
                forgetProgress(notification.id)
            }

            return outcome
        },
    }),

    /** Over after one try, also for the browsers that were not reached. Claimed first, as dispatchEmail. */
    dispatchPush: defineSubOperation(notificationMethodInternalContract.dispatchPush, {
        read: false,
        operation: async ({ prisma, params }): Promise<DispatchOutcome> => {
            const { notification, recipients } = await readForDispatch(prisma, params.notificationId, 'push')
            const subscriptions = await prisma.browserPushSubscription.findMany({
                where: { user: recipients },
                include: pushRecipientIncluder,
            })

            const { pushed, goneSubscriptionIds } = await sendNotificationPushes(notification, subscriptions)

            await prisma.browserPushSubscription.deleteMany({
                where: {
                    id: {
                        in: goneSubscriptionIds,
                    },
                },
            })
            await prisma.notification.update({
                where: { id: notification.id },
                data: { pushDispatchedAt: new Date() },
            })

            return { state: 'OVER', reached: pushed }
        },
    }),

    /**
     * Marks the notification as dispatched in the same transaction. A notification is in a feed once, also when it is
     * dispatched again. Claimed first, as dispatchEmail.
     */
    dispatchFeed: defineSubOperation(notificationMethodInternalContract.dispatchFeed, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }): Promise<DispatchOutcome> => {
            const { notification, recipients } = await readForDispatch(prisma, params.notificationId, 'feed')
            const users = await prisma.user.findMany({
                where: recipients,
                select: { id: true },
            })

            const [{ count }] = await prisma.$transaction([
                prisma.feedItem.createMany({
                    data: users.map(user => ({ userId: user.id, notificationId: notification.id })),
                    skipDuplicates: true,
                }),
                prisma.notification.update({
                    where: { id: notification.id },
                    data: { feedDispatchedAt: new Date() },
                }),
            ])

            return { state: 'OVER', reached: count }
        },
    }),

    /**
     * Materializes the weekly digest outbox: for every weekly-undispatched notification created
     * before `params.before`, resolves who should receive it right now (so subscription,
     * membership and visibility changes since creation count) and writes one outbox row per
     * recipient - marking the notifications weekly-dispatched in the same transaction, which is
     * what makes repeated calls on the digest day harmless. The rows are sent and deleted by
     * sendWeeklyMail.
     */
    materializeWeeklyOutbox: defineSubOperation(notificationMethodInternalContract.materializeWeeklyOutbox, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const notifications = await prisma.notification.findMany({
                where: {
                    emailWeeklyDispatchedAt: null,
                    createdAt: {
                        lt: params.before,
                    },
                    channel: {
                        availableMethods: {
                            emailWeekly: true,
                        },
                    },
                },
                include: notificationDispatchIncluder,
                orderBy: {
                    createdAt: 'asc',
                },
            })

            if (notifications.length === 0) return { notifications: 0, entries: 0 }

            const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
            const channels = notificationChannelLib.linksById(
                await prisma.notificationChannel.findMany({ select: { id: true, parentId: true } })
            )
            // Resolved outside the transaction, since a long backlog could outlast its timeout.
            const entries = (await Promise.all(notifications.map(async notification => {
                const chainIds = notificationChannelLib.findChainIds(notification.channelId, channels)
                const access = await readChannelAccess({ prisma, channel: notification.channel, defaultPermissions })
                const recipients = await prisma.user.findMany({
                    where: recipientsWhere(notification, 'emailWeekly', defaultPermissions, chainIds, access),
                    select: { id: true },
                })
                return recipients.map(user => ({
                    userId: user.id,
                    notificationId: notification.id,
                }))
            }))).flat()

            await prisma.$transaction([
                prisma.weeklyMailOutboxEntry.createMany({
                    data: entries,
                    skipDuplicates: true,
                }),
                prisma.notification.updateMany({
                    where: {
                        id: {
                            in: notifications.map(notification => notification.id),
                        },
                    },
                    data: { emailWeeklyDispatchedAt: new Date() },
                }),
            ])

            return { notifications: notifications.length, entries: entries.length }
        },
    }),

    /**
     * @returns How many digests were sent and how many are to be tried again. One that is skipped or given up is neither.
     */
    sendWeeklyMail: defineSubOperation(notificationMethodInternalContract.sendWeeklyMail, {
        read: false,
        operation: async ({ prisma }) => {
            const outboxEntries = await prisma.weeklyMailOutboxEntry.findMany({
                include: {
                    notification: {
                        include: {
                            channel: {
                                select: {
                                    name: true,
                                },
                            },
                        },
                    },
                    user: {
                        select: { ...userBasicSelection, email: true },
                    },
                },
                orderBy: {
                    notification: {
                        createdAt: 'asc',
                    },
                },
            })

            const now = Date.now()
            const due = oneDigestForEachUser(outboxEntries).filter(({ user }) => (digestRetryFrom.get(user.id) ?? 0) <= now)

            const send = async (digest: WeeklyDigest) => {
                // Set before it is sent, so that one that is lost does not stand before the others at the next run.
                digestRetryFrom.set(digest.user.id, now + weeklyDigest.retryAfterMinutes * 60 * 1000)
                const tried = await sendWeeklyDigest(digest, now)
                if (tried.fate === 'KEPT') return tried

                await prisma.weeklyMailOutboxEntry.deleteMany({
                    where: { id: { in: digest.entries.map(entry => entry.id) } },
                })
                digestRetryFrom.delete(digest.user.id)
                return tried
            }

            const tries: DigestTry[] = []
            // A silent server can hold each batch for minutes, and the worker may not be held for that many.
            while (due.length > 0 && Date.now() < now + mailSending.bulk.beginWithinMs) {
                const batch = await Promise.all(due.splice(0, mailSending.bulk.connections).map(
                    digest => send(digest).catch((reason: unknown): DigestTry => ({ fate: 'KEPT', reason }))
                ))
                tries.push(...batch)
                // The server is most likely away, and each of the rest could wait out its silence.
                if (batch.every(({ fate }) => fate === 'KEPT')) break
            }

            const kept = tries.filter(tried => tried.fate === 'KEPT')
            kept.forEach(({ reason }) => logger.error('Failed to send a weekly digest', { error: reason }))

            return { digests: tries.filter(({ fate }) => fate === 'SENT').length, failed: kept.length }
        },
    }),
} as const

function oneDigestForEachUser(outboxEntries: (WeeklyDigest['entries'][number] & Pick<WeeklyDigest, 'user'>)[]) {
    const digests = new Map<number, WeeklyDigest>()
    outboxEntries.forEach(entry => {
        const digest = digests.get(entry.userId)
        if (digest) digest.entries.push(entry)
        else digests.set(entry.userId, { user: entry.user, entries: [entry] })
    })
    return Array.from(digests.values())
}
