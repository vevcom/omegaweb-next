'use client'
import { Paging } from './Paging'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const EventRegistrationDetailedPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPageDetailed'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
