import '@ow-server-only'
import { feedItemSelection, feedPageOrder } from './constants'
import { feedContract } from './contract'
import { sortedPageSelection } from '@/lib/paging/sortedPageSelection'
import { replaceSpecialSymbols } from '@/services/notifications/methods/helpers'
import { defineOperation } from '@/services/serviceOperation'
import { userBasicSelection } from '@/services/users/constants'
import type { FeedItemFiltered } from './types'

export const feedOperations = {
    /** The user's feed, newest first, with the texts as they are to this user. */
    readPage: defineOperation(feedContract.readPage, {
        read: true,
        authorizerData: ({ params }) => ({ userId: params.paging.details.userId }),
        operation: async ({ prisma, params }): Promise<FeedItemFiltered[]> => {
            const { userId } = params.paging.details
            const user = await prisma.user.findUniqueOrThrow({
                where: { id: userId },
                select: userBasicSelection,
            })
            const { where, ...selection } = sortedPageSelection(params.paging.page, feedPageOrder)
            const items = await prisma.feedItem.findMany({
                ...selection,
                where: { AND: [where, { userId }] },
                select: feedItemSelection,
            })
            return items.map(item => ({
                ...item,
                notification: {
                    ...item.notification,
                    title: replaceSpecialSymbols(item.notification.title, user),
                    message: replaceSpecialSymbols(item.notification.message, user),
                },
            }))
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
} as const
