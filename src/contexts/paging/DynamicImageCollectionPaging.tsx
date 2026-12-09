'use client'
import { generatePaging } from './PagingGenerator'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'

export const [DynamicImageCollectionPagingContext, DynamicImageCollectionPagingProvider] = generatePaging({
    capability: dynamicImageCapabilities.readCollectionPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
