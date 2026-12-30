'use client'
import { PagingContext } from './PagingContext'
import { bulshitClientCapabilities } from '@/capabilities/bulshit/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const BulshitPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(bulshitClientCapabilities, 'readPage'),
    getCursor: ({ lastElement: { timestamp, id } }) => ({ timestamp, id }),
})
