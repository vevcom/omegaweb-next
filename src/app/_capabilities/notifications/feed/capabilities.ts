import { archiveFeedItemAction, markFeedItemsAsSeenAction, readFeedPageAction } from './actions'
import { feedContract } from '@/services/notifications/feed/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const feedCapabilities = defineCapabilities(feedContract, {
    readPage: readFeedPageAction,
    markAsSeen: markFeedItemsAsSeenAction,
    archive: archiveFeedItemAction,
})
