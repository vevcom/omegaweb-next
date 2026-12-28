'use client'
import { PagingContext } from './PagingContext'
import { feedClientCapabilities } from '@/capabilities/notifications/feed/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const FeedPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(feedClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ notificationId: lastElement.notificationId }),
})
