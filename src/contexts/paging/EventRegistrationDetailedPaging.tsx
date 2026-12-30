'use client'
import { PagingContext } from './PagingContext'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { registrationPageCursor } from '@/services/events/registration/registrationPageCursor'

export const EventRegistrationDetailedPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPageDetailed'),
    getCursor: ({ lastElement }) => registrationPageCursor(lastElement),
})
