import { archiveFeedItemAction, markFeedItemsAsSeenAction, readFeedPageAction, readUnseenInFeedAction } from './actions'
import { feedContract } from '@/services/notifications/feed/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const feedCapabilities = defineCapabilities(feedContract, {
    readPage: readFeedPageAction,
    readUnseen: readUnseenInFeedAction,
    markAsSeen: markFeedItemsAsSeenAction,
    archive: archiveFeedItemAction,
})
