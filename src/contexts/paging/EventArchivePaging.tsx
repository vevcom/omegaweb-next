'use client'
import { generatePaging } from './PagingGenerator'
import { eventClientCapabilities } from '@/capabilities/events/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [EventArchivePagingContext, EventArchivePagingProvider] = generatePaging({
    capability: ClientCapabilities.under(eventClientCapabilities, 'readManyArchivedPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
