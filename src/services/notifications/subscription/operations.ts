import '@ow-server-only'
import { notificationMethodIncluder } from './constants'
import { notificationSubscriptionContract, notificationSubscriptionInternalContract } from './contract'
import { notificationSubscriptionLib } from './lib'
import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'
import { rootNotificationChannel } from '@/services/notifications/channels/special/rootNotificationChannel'
import { allNotificationMethodsOn, notificationMethodsOfNewUser } from '@/services/notifications/constants'
import { readAccessibleChannelIds } from '@/services/notifications/channels/access'
import {
    availableNotificationMethodIncluder,
    channelOfAccessSelection,
} from '@/services/notifications/channels/subservice/constants'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { Prisma } from '@/prisma-generated-pn-types'
import type { ResolvedSubscription, Subscription } from './types'

export const notificationSubscriptionOperations = {
    readChannels: defineOperation(notificationSubscriptionContract.readChannels, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }) => {
            const channels = await prisma.notificationChannel.findMany({
                where: { purpose: { in: ['SPECIAL', 'MANUAL'] } },
                include: availableNotificationMethodIncluder,
            })
            const subscriptions = (await readSubscriptions(prisma, userId, channels.map(channel => channel.id)))
                .filter(subscription => subscription.hasAccess)
            const accessibleIds = new Set(subscriptions.map(subscription => subscription.channelId))
            return { channels: channels.filter(channel => accessibleIds.has(channel.id)), subscriptions }
        },
    }),

    /** The user's subscription to the channels asked for, see notificationSubscriptionLib.resolve. */
    read: defineOperation(notificationSubscriptionContract.read, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: ({ prisma, params }) => readSubscriptions(prisma, params.userId, params.channelIds),
    }),

    /**
     * Sets the user's own methods for a channel, which from then on decide what they get there,
     * whatever they have on the channels above. Every method off is kept as a row too, since the
     * channel would otherwise follow the one above again. With includeChildren, the rows the user
     * has for the channels under it are dropped, so those follow this one.
     * @returns The subscription as it is afterwards.
     */
    update: defineOperation(notificationSubscriptionContract.update, {
        read: false,
        authorizerData: async ({ prisma, params }) => {
            const channel = await prisma.notificationChannel.findUniqueOrThrow({
                where: { id: params.channelId },
                select: channelOfAccessSelection,
            })
            const accessibleIds = await readAccessibleChannelIds(prisma, params.userId, [channel])
            return { userId: params.userId, hasChannelAccess: accessibleIds.has(channel.id) }
        },
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data: { includeChildren, ...methods } }): Promise<Subscription> => {
            const channel = await prisma.notificationChannel.findUniqueOrThrow({
                where: { id: params.channelId },
                include: availableNotificationMethodIncluder,
            })
            if (!notificationChannelLib.validateMethods(channel.availableMethods, methods)) {
                throw new ServiceError('BAD PARAMETERS', 'Metodene må være blant de tilgjengelige metodene.')
            }

            if (includeChildren) {
                const channels = await prisma.notificationChannel.findMany({ include: availableNotificationMethodIncluder })
                await destroySubscriptions(prisma, {
                    userId: params.userId,
                    channelId: { in: notificationChannelLib.findDescendantIds(params.channelId, channels) },
                })
            }

            const existing = await prisma.notificationSubscription.findUnique({
                where: { userId_channelId: params },
                select: { methodsId: true },
            })
            if (existing) {
                await prisma.notificationMethod.update({ where: { id: existing.methodsId }, data: methods })
                return prisma.notificationSubscription.findUniqueOrThrow({
                    where: { userId_channelId: params },
                    include: notificationMethodIncluder,
                })
            }
            return prisma.notificationSubscription.create({
                data: {
                    user: { connect: { id: params.userId } },
                    channel: { connect: { id: params.channelId } },
                    methods: { create: methods },
                },
                include: notificationMethodIncluder,
            })
        },
    }),

    internal: {
        /**
         * Subscribes a user to a channel with every method it offers, for a system that signs its
         * users up as a default, such as an event its registrants. A subscription they have already
         * is left as it is.
         */
        subscribeByDefault: defineSubOperation(notificationSubscriptionInternalContract.subscribeByDefault, {
            read: false,
            operation: async ({ prisma, params }): Promise<void> => {
                const existing = await prisma.notificationSubscription.findUnique({
                    where: { userId_channelId: params },
                    select: { id: true },
                })
                if (existing) return

                const channel = await prisma.notificationChannel.findUniqueOrThrow({
                    where: { id: params.channelId },
                    include: availableNotificationMethodIncluder,
                })
                await prisma.notificationSubscription.create({
                    data: {
                        user: { connect: { id: params.userId } },
                        channel: { connect: { id: params.channelId } },
                        methods: { create: channel.availableMethods },
                    },
                })
            },
        }),

        /**
         * Subscribes a user to ROOT with `notificationMethodsOfNewUser`, as far as ROOT offers them. Called in the
         * transaction that creates the user, wherever one is created.
         */
        subscribeNewUser: defineSubOperation(notificationSubscriptionInternalContract.subscribeNewUser, {
            read: false,
            operation: async ({ prisma, params }): Promise<void> => {
                const root = await rootNotificationChannel.internal.read.internalCall({ prisma })
                await prisma.notificationSubscription.create({
                    data: {
                        user: { connect: { id: params.userId } },
                        channel: { connect: { id: root.id } },
                        methods: {
                            create: notificationChannelLib.methodsWithin(
                                notificationMethodsOfNewUser,
                                root.availableMethods,
                            ),
                        },
                    },
                })
            },
        }),
    },
} as const

async function readSubscriptions(
    prisma: PrismaPossibleTransaction<false>,
    userId: number,
    channelIds: number[],
): Promise<ResolvedSubscription[]> {
    const [channels, subscriptions] = await Promise.all([
        prisma.notificationChannel.findMany({
            select: {
                ...channelOfAccessSelection,
                parentId: true,
                availableMethods: { select: allNotificationMethodsOn },
            },
        }),
        prisma.notificationSubscription.findMany({
            where: { userId },
            include: notificationMethodIncluder,
        }),
    ])
    const accessibleIds = await readAccessibleChannelIds(
        prisma, userId, channels.filter(channel => channelIds.includes(channel.id))
    )
    return notificationSubscriptionLib.resolve(channels, subscriptions, channelIds)
        .map(subscription => ({ ...subscription, hasAccess: accessibleIds.has(subscription.channelId) }))
}

/** Deletes the subscriptions matched, and their method rows, which do not cascade. */
async function destroySubscriptions(prisma: Prisma.TransactionClient, where: Prisma.NotificationSubscriptionWhereInput) {
    const subscriptions = await prisma.notificationSubscription.findMany({ where, select: { methodsId: true } })
    await prisma.notificationSubscription.deleteMany({ where })
    await prisma.notificationMethod.deleteMany({
        where: { id: { in: subscriptions.map(subscription => subscription.methodsId) } },
    })
}
