'use client'
import { PagingContext } from './PagingContext'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const OldNewsPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(newsClientCapabilities, 'readOldPage'),
    getCursor: ({ lastElement: { article, id } }) => ({ articleCreatedAt: article.createdAt, id }),
})
