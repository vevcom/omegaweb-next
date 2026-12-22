'use client'
import { Paging } from './Paging'
import { eventRegistrationClientCapabilities } from '@/capabilities/events/registration/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const EventRegistrationPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(eventRegistrationClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
