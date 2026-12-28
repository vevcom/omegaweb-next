'use client'
import { PagingContext } from './PagingContext'
import { omegaquoteClientCapabilities } from '@/capabilities/omegaquotes/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const OmegaquotePaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(omegaquoteClientCapabilities, 'readPage'),
    getCursor: ({ lastElement: { timestamp, id } }) => ({ timestamp, id }),
})
