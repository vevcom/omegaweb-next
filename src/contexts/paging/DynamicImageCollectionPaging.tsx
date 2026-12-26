'use client'
import { Paging } from './Paging'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const DynamicImageCollectionPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(dynamicImageClientCapabilities, 'readCollectionPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
