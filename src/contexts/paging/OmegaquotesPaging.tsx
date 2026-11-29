'use client'
import { generatePaging } from '@/contexts/paging/PagingGenerator'
import { omegaquoteCapabilities } from '@/capabilities/omegaquotes/capabilities'

export const [OmegaquotePagingContext, OmegaquotePagingProvider] = generatePaging({
    capability: omegaquoteCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
