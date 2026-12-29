'use client'
import { PagingContext } from './PagingContext'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { eventRegistrationLib } from '@/services/events/registration/lib'

export const EventRegistrationPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => eventRegistrationLib.pageCursor(lastElement),
})
