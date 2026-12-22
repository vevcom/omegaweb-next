'use client'
import { generatePaging } from './PagingGenerator'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [EventRegistrationDetailedPagingContext, EventRegistrationDetailedPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPageDetailed'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
