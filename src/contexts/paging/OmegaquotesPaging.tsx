'use client'
import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { omegaquoteClientCapabilities } from '@/capabilities/omegaquotes/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [OmegaquotePagingContext, OmegaquotePagingProvider] = generatePaging({
    capability: ClientCapabilities.under(omegaquoteClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
