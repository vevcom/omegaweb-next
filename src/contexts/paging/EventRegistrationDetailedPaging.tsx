'use client'
import { generatePaging } from './PagingGenerator'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'

export const [EventRegistrationDetailedPagingContext, EventRegistrationDetailedPagingProvider] = generatePaging({
    capability: eventRegistrationCapabilities.readPageDetailed,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
