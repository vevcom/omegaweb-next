'use client'
import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { lockerClientCapabilities } from '@/capabilities/lockers/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [LockerPagingContext, LockerPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(lockerClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
