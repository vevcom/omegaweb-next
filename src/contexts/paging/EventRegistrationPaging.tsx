'use client'
import { generatePaging } from './PagingGenerator'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'

export const [EventRegistrationPagingContext, EventRegistrationPagingProvider] = generatePaging({
    capability: eventRegistrationCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
