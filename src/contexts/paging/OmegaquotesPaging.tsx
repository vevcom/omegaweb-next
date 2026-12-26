'use client'
import { Paging } from './Paging'
import { omegaquoteClientCapabilities } from '@/capabilities/omegaquotes/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const OmegaquotePaging = Paging.fromCapability({
    capability: ClientCapabilities.under(omegaquoteClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
