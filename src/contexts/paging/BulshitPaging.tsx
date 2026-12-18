'use client'
import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { bulshitCapabilities } from '@/capabilities/bulshit/capabilities'

export const [BulshitPagingContext, BulshitPagingProvider] = generatePaging({
    capability: bulshitCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
