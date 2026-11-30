'use client'
import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'

export const [LockerPagingContext, LockerPagingProvider] = generatePaging({
    capability: lockerCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
