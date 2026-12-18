'use client'
import { generatePaging } from './PagingGenerator'
import { newsCapabilities } from '@/capabilities/news/capabilities'

export const [OldNewsPagingContext, OldNewsPagingProvider] = generatePaging({
    capability: newsCapabilities.readOldPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
