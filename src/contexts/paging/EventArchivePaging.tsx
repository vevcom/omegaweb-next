'use client'
import { PagingContext } from './PagingContext'
import { eventClientCapabilities } from '@/capabilities/events/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const EventArchivePaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(eventClientCapabilities, 'readManyArchivedPage'),
    getCursor: ({ lastElement: { eventStart, id } }) => ({ eventStart, id }),
})
