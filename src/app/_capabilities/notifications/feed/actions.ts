'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { feedOperations } from '@/services/notifications/feed/operations'

export const readFeedPageAction = makeAction(feedOperations.readPage)
export const markFeedItemsAsSeenAction = makeAction(feedOperations.markAsSeen)
export const archiveFeedItemAction = makeAction(feedOperations.archive)
