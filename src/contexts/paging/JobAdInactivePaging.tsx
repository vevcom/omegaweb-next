'use client'
import { generatePaging } from './PagingGenerator'
import { jobAdCapabilities } from '@/capabilities/careers/jobAds/capabilities'

export const [JobAdInactivePagingContext, JobAdInactivePagingProvider] = generatePaging({
    capability: jobAdCapabilities.readInactivePage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
