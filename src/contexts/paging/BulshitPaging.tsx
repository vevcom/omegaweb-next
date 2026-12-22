'use client'
import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { bulshitClientCapabilities } from '@/capabilities/bulshit/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [BulshitPagingContext, BulshitPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(bulshitClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
