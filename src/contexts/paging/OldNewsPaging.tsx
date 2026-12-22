'use client'
import { generatePaging } from './PagingGenerator'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [OldNewsPagingContext, OldNewsPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(newsClientCapabilities, 'readOldPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
