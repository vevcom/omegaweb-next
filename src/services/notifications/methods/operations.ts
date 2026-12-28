import '@ow-server-only'
import { sendNotificationEmails } from './dispatch'
import { sendNotificationPushes } from './dispatchPush'
import { sendAppPushes } from './dispatchAppPush'
import { pushIsConfigured, pushRecipientIncluder } from './constants'
import { sendWeeklyEmailDigest } from './dispatchWeekly'
import { notificationDispatchIncluder, readChannelChainIds, recipientsWhere } from './recipients'
import { notificationMethodInternalContract } from './contract'
import logger from '@/lib/logger'
import { appPushPlatforms } from '@/lib/appPush/constants'
import { userBasicSelection } from '@/services/users/constants'
import { permissionOperations } from '@/services/permissions/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import { channelsById, findChainIds } from '@/services/notifications/channels/subservice/helpers'

export const notificationMethodOperations = {
    /**
     * Dispatches one notification through the immediate email method: resolves who should receive
     * it right now (see recipientsWhere), sends them the mail, and marks the notification email-
     * dispatched. The caller (the notification worker) is responsible for claiming the
     * notification first, so two workers never dispatch the same one.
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
            const recipients = await prisma.user.findMany({
                where: recipientsWhere(notification, 'email', defaultPermissions, chainIds),
                select: { ...userBasicSelection, email: true },
            })

            const sent = await sendNotificationEmails(notification.channel.mailAlias.address, notification, recipients)

            await prisma.notification.update({
                where: { id: notification.id },
                data: { emailDispatchedAt: new Date() },
            })

            return { recipients: sent }
        },
    }),

    /**
     * Dispatches one notification through the push method, the way dispatchEmail does by email: to
     * the browsers and the phones of those who should receive it, by the keys the server has. Those
     * that the push services report as gone are deleted.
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
            const user = recipientsWhere(notification, 'push', defaultPermissions, chainIds)
            const browsers = pushIsConfigured ? await prisma.browserPushSubscription.findMany({
                where: { user },
                include: pushRecipientIncluder,
            }) : []
            const phones = await prisma.appPushDevice.findMany({
                where: { user, platform: { in: appPushPlatforms() } },
                include: pushRecipientIncluder,
            })

            const [toBrowsers, toPhones] = await Promise.all([
                sendNotificationPushes(notification, browsers),
                sendAppPushes(notification, phones),
            ])

            await prisma.browserPushSubscription.deleteMany({
                where: {
                    id: {
                        in: toBrowsers.goneSubscriptionIds,
                    },
                },
            })
            await prisma.appPushDevice.deleteMany({
                where: {
                    id: {
                        in: toPhones.goneDeviceIds,
                    },
                },
            })
            await prisma.notification.update({
                where: { id: notification.id },
                data: { pushDispatchedAt: new Date() },
            })

            return {
                pushed: toBrowsers.pushed + toPhones.pushed,
                gone: toBrowsers.goneSubscriptionIds.length + toPhones.goneDeviceIds.length,
            }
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
            const channels = channelsById(
                await prisma.notificationChannel.findMany({ select: { id: true, parentId: true } })
            )
            // Resolved outside the transaction, since a long backlog could outlast its timeout.
            const entries = (await Promise.all(notifications.map(async notification => {
                const recipients = await prisma.user.findMany({
                    where: recipientsWhere(
                        notification, 'emailWeekly', defaultPermissions, findChainIds(notification.channelId, channels)
                    ),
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
     * rows and is retried on the next run. A digest skipped for being invalid is neither: it is
     * not sent, and its rows are deleted as a retry would fail the same way.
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

            const results = await Promise.allSettled(Array.from(entriesByUser.values()).map(async userEntries => {
                const sent = await sendWeeklyEmailDigest(
                    userEntries[0].user,
                    userEntries.map(entry => entry.notification)
                )

                // Only delete after the mail went out or was skipped as invalid - a failed digest
                // keeps its rows and is retried on the next run (at worst duplicating a digest that
                // failed mid-send).
                await prisma.weeklyMailOutboxEntry.deleteMany({
                    where: {
                        id: {
                            in: userEntries.map(entry => entry.id),
                        },
                    },
                })

                return sent
            }))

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
