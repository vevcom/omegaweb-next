'use client'
import { Paging } from './Paging'
import { lockerClientCapabilities } from '@/capabilities/lockers/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const LockerPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(lockerClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
