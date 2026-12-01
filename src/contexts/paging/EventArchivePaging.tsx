'use client'
import { generatePaging } from './PagingGenerator'
import { eventCapabilities } from '@/capabilities/events/capabilities'

export const [EventArchivePagingContext, EventArchivePagingProvider] = generatePaging({
    capability: eventCapabilities.readManyArchivedPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
