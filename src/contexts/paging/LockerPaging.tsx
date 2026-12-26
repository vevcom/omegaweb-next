'use client'
import { PagingContext } from './PagingContext'
import { lockerClientCapabilities } from '@/capabilities/lockers/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const LockerPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(lockerClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
