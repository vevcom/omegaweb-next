'use client'
import { PagingContext } from './PagingContext'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const DynamicImageCollectionPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(dynamicImageClientCapabilities, 'readCollectionPage'),
    getCursor: ({ lastElement: { createdAt, name } }) => ({ createdAt, name }),
})
