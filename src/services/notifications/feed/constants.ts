import type { SortKeys } from '@/lib/paging/sortedPageSelection'
import type { FeedItem, Prisma } from '@/prisma-generated-pn-types'

export const feedItemSelection = {
    notificationId: true,
    seenAt: true,
    notification: {
        select: {
            title: true,
            message: true,
            url: true,
            createdAt: true,
            channel: { select: { name: true } },
        },
    },
} as const satisfies Prisma.FeedItemSelect

export const feedPageOrder: SortKeys<
    Pick<FeedItem, 'notificationId'>,
    Prisma.FeedItemWhereInput,
    Prisma.FeedItemOrderByWithRelationInput
> = [
    { cursor: 'notificationId', direction: 'desc', column: <At>(notificationId: At) => ({ notificationId }) },
]
