'use client'
import { Paging } from './Paging'
import { eventClientCapabilities } from '@/capabilities/events/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const EventArchivePaging = Paging.fromCapability({
    capability: ClientCapabilities.under(eventClientCapabilities, 'readManyArchivedPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
