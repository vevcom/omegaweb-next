'use client'
import { generatePaging } from './PagingGenerator'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [EventRegistrationPagingContext, EventRegistrationPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
