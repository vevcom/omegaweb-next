'use client'
import { generatePaging } from './PagingGenerator'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [DynamicImageCollectionPagingContext, DynamicImageCollectionPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(dynamicImageClientCapabilities, 'readCollectionPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
