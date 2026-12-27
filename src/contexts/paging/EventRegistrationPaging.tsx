'use client'
import { PagingContext } from './PagingContext'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { registrationPageCursor } from '@/services/events/registration/registrationPageCursor'

export const EventRegistrationPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => registrationPageCursor(lastElement),
})
