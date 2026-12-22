'use client'
import { Paging } from './Paging'
import { bulshitClientCapabilities } from '@/capabilities/bulshit/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const BulshitPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(bulshitClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
