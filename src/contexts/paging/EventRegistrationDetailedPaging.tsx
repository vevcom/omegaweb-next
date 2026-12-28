'use client'
import { PagingContext } from './PagingContext'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const EventRegistrationDetailedPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPageDetailed'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
