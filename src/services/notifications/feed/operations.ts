import '@ow-server-only'
import { feedItemSelection, feedPageOrder, newestUnseenCount } from './constants'
import { feedContract } from './contract'
import { orderByOf, sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { notificationMethodLib } from '@/services/notifications/methods/lib'
import { defineOperation } from '@/services/serviceOperation'
import { userBasicSelection } from '@/services/users/constants'
import type { FeedItemFiltered } from './types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

export const feedOperations = {
    /** The user's feed or what they have archived of it, newest first, with the texts as they are to this user. */
    readPage: defineOperation(feedContract.readPage, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.paging.details.userId }),
        operation: async ({ prisma, params }): Promise<FeedItemFiltered[]> => {
            const { userId, archived } = params.paging.details
            const { where, ...selection } = sortedPageSelection(params.paging.page, feedPageOrder)
            const items = await prisma.feedItem.findMany({
                ...selection,
                where: { AND: [where, { userId, archivedAt: archived ? { not: null } : null }] },
                select: feedItemSelection,
            })
            return await asReadBy(prisma, userId, items)
        },
    }),
    /** The newest of the unseen in the user's feed, and how many there are in all. */
    readUnseen: defineOperation(feedContract.readUnseen, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId } }) => {
            const where = { userId, seenAt: null }
            const [items, count] = await Promise.all([
                prisma.feedItem.findMany({
                    where,
                    orderBy: orderByOf(feedPageOrder),
                    take: newestUnseenCount,
                    select: feedItemSelection,
                }),
                prisma.feedItem.count({ where }),
            ])
            return { newest: await asReadBy(prisma, userId, items), count }
        },
    }),
    markAsSeen: defineOperation(feedContract.markAsSeen, {
        read: false,
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params, data }) => {
            await prisma.feedItem.updateMany({
                where: {
                    userId: params.userId,
                    notificationId: { in: data.notificationIds },
                    seenAt: null,
                },
                data: { seenAt: new Date() },
            })
        },
    }),
    /** Archives an item of the user's feed, which is then seen too. One archived already, or gone, is left as it is. */
    archive: defineOperation(feedContract.archive, {
        read: false,
        transaction: 'OPENS',
        authorizerData: ({ params }) => ({ userId: params.userId }),
        operation: async ({ prisma, params: { userId, notificationId } }) => {
            const now = new Date()
            await prisma.$transaction([
                prisma.feedItem.updateMany({ where: { userId, notificationId, seenAt: null }, data: { seenAt: now } }),
                prisma.feedItem.updateMany({
                    where: { userId, notificationId, archivedAt: null },
                    data: { archivedAt: now },
                }),
            ])
        },
    }),
} as const

/** The items with their texts as they are to the user. */
async function asReadBy(prisma: PrismaPossibleTransaction<false>, userId: number, items: FeedItemFiltered[]) {
    if (items.length === 0) return []
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: userBasicSelection,
    })
    return items.map(item => ({
        ...item,
        notification: {
            ...item.notification,
            title: notificationMethodLib.replaceSpecialSymbols(item.notification.title, user),
            message: notificationMethodLib.replaceSpecialSymbols(item.notification.message, user),
        },
    }))
}
