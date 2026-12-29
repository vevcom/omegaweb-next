import '@ow-server-only'
import { sendNotificationEmails } from './dispatch'
import { sendNotificationPushes } from './dispatchPush'
import { pushRecipientIncluder, weeklyDigest } from './constants'
import { sendWeeklyEmailDigest } from './dispatchWeekly'
import { notificationDispatchIncluder, readChannelChainIds, recipientsWhere } from './recipients'
import { notificationMethodInternalContract } from './contract'
import { bulkMailRetry, MAX_CONNECTIONS } from '@/services/mail/send/constants'
import logger from '@/lib/logger'
import { userBasicSelection } from '@/services/users/constants'
import { permissionOperations } from '@/services/permissions/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import { readChannelAccess } from '@/services/notifications/channels/access'
import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'

/**
 * From when the digest of a user is tried again, by their id, when the mail server has not taken it. The
 * outbox holds no such time, so a worker that is started again tries once more than it would have.
 */
const digestRetryFrom = new Map<number, number>()

export const notificationMethodOperations = {
    /**
     * Dispatches one notification through the immediate email method: resolves who should receive
     * it right now (see recipientsWhere), sends them the mail, and marks the notification email-
     * dispatched unless some of the mails are to be tried again. The caller (the notification worker)
     * is responsible for claiming the notification first, so two workers never dispatch the same one.
     */
    dispatchEmail: defineSubOperation(notificationMethodInternalContract.dispatchEmail, {
        read: false,
        operation: async ({ prisma, params }) => {
            const notification = await prisma.notification.findUniqueOrThrow({
                where: { id: params.notificationId },
                include: notificationDispatchIncluder,
            })

            const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
            const chainIds = await readChannelChainIds(prisma, notification.channelId)
            const access = await readChannelAccess({ prisma, channel: notification.channel, defaultPermissions })
            const recipients = await prisma.user.findMany({
                where: recipientsWhere(notification, 'email', defaultPermissions, chainIds, access),
                select: { ...userBasicSelection, email: true },
            })

            const { taken, isOver } = await sendNotificationEmails(
                notification.channel.mailAlias.address, notification, recipients
            )
            if (isOver) {
                await prisma.notification.update({
                    where: { id: notification.id },
                    data: { emailDispatchedAt: new Date() },
                })
            }

            return { recipients: taken, isOver }
        },
    }),

    /**
     * Dispatches one notification through the push method, the way dispatchEmail does by email.
     * Subscriptions that the push services report as gone are deleted.
     */
    dispatchPush: defineSubOperation(notificationMethodInternalContract.dispatchPush, {
        read: false,
        operation: async ({ prisma, params }) => {
            const notification = await prisma.notification.findUniqueOrThrow({
                where: { id: params.notificationId },
                include: notificationDispatchIncluder,
            })

            const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
            const chainIds = await readChannelChainIds(prisma, notification.channelId)
            const access = await readChannelAccess({ prisma, channel: notification.channel, defaultPermissions })
            const recipients = await prisma.browserPushSubscription.findMany({
                where: {
                    user: recipientsWhere(notification, 'push', defaultPermissions, chainIds, access),
                },
                include: pushRecipientIncluder,
            })

            const { pushed, goneSubscriptionIds } = await sendNotificationPushes(notification, recipients)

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

            return { pushed, gone: goneSubscriptionIds.length }
        },
    }),

    /**
     * Puts one notification in the feed of each who should receive it right now (see recipientsWhere), and marks it
     * feed-dispatched in the same transaction. A notification is in a feed once, also when it is dispatched again.
     */
    dispatchFeed: defineSubOperation(notificationMethodInternalContract.dispatchFeed, {
        read: false,
        transaction: 'OPENS',
        operation: async ({ prisma, params }) => {
            const notification = await prisma.notification.findUniqueOrThrow({
                where: { id: params.notificationId },
                include: notificationDispatchIncluder,
            })

            const defaultPermissions = await permissionOperations.readDefaultPermissions.internalCall({})
            const chainIds = await readChannelChainIds(prisma, notification.channelId)
            const access = await readChannelAccess({ prisma, channel: notification.channel, defaultPermissions })
            const recipients = await prisma.user.findMany({
                where: recipientsWhere(notification, 'feed', defaultPermissions, chainIds, access),
                select: { id: true },
            })

            const [{ count }] = await prisma.$transaction([
                prisma.feedItem.createMany({
                    data: recipients.map(user => ({ userId: user.id, notificationId: notification.id })),
                    skipDuplicates: true,
                }),
                prisma.notification.update({
                    where: { id: notification.id },
                    data: { feedDispatchedAt: new Date() },
                }),
            ])

            return { items: count }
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
     * Drains the weekly digest outbox: one mail per user containing every notification queued for
     * them, deleting each user's rows once their digest has been sent. Called by the notification
     * worker after materializeWeeklyOutbox, never from a request.
     *
     * @returns How many digests were sent and how many failed. A failed digest keeps its outbox
     * rows and is retried after a while, until it is too old, see `weeklyDigest`, but for as long as it takes
     * when the mail server was not there for it. A digest skipped for being invalid or
     * refused for good is neither: it is not sent, and its rows are deleted as a retry would fail the same way.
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

            const entriesByUser = new Map<number, typeof outboxEntries>()
            outboxEntries.forEach(entry => {
                const userEntries = entriesByUser.get(entry.userId)
                if (userEntries) userEntries.push(entry)
                else entriesByUser.set(entry.userId, [entry])
            })

            const now = Date.now()
            const giveUpBefore = now - weeklyDigest.retryDays * 24 * 60 * 60 * 1000
            const due = Array.from(entriesByUser.values())
                .filter(([{ userId }]) => (digestRetryFrom.get(userId) ?? 0) <= now)

            const send = async (userEntries: typeof outboxEntries) => {
                const { user } = userEntries[0]
                // Set before it is sent, so that one that is lost does not stand before the others at the next run.
                digestRetryFrom.set(user.id, now + weeklyDigest.retryMinutes * 60 * 1000)
                const outcome = await sendWeeklyEmailDigest(user, userEntries.map(entry => entry.notification))

                if (outcome === 'NOT_NOW') {
                    if (userEntries.some(entry => entry.createdAt.getTime() > giveUpBefore)) {
                        throw new Error(`the mail server has not taken the one of user ${user.id} yet`)
                    }
                    logger.error(`Gave up the weekly digest of user ${user.id}, which the mail server never took`)
                }
                digestRetryFrom.delete(user.id)

                // Only delete after the mail went out or was skipped for good - a failed digest
                // keeps its rows and is retried later (at worst duplicating a digest that
                // failed mid-send).
                await prisma.weeklyMailOutboxEntry.deleteMany({
                    where: {
                        id: {
                            in: userEntries.map(entry => entry.id),
                        },
                    },
                })

                return outcome === 'SENT'
            }

            const results: PromiseSettledResult<boolean>[] = []
            // A silent server can hold each batch for minutes, and the worker may not be held for that many.
            while (due.length > 0 && Date.now() < now + bulkMailRetry.maxMs) {
                const batch = await Promise.allSettled(due.splice(0, MAX_CONNECTIONS.bulk).map(send))
                results.push(...batch)
                // The server is most likely away, and each of the rest could wait out its silence.
                if (batch.every(({ status }) => status === 'rejected')) break
            }

            const failed = results.filter(result => result.status === 'rejected')
            failed.forEach(result => {
                if (result.status === 'rejected') logger.error(`Failed to send a weekly digest: ${result.reason}`)
            })

            return {
                digests: results.filter(result => result.status === 'fulfilled' && result.value).length,
                failed: failed.length,
            }
        },
    }),
} as const
