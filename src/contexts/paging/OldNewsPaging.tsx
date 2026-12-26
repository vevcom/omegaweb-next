'use client'
import { Paging } from './Paging'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const OldNewsPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(newsClientCapabilities, 'readOldPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
