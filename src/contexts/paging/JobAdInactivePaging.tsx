'use client'
import { generatePaging } from './PagingGenerator'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [JobAdInactivePagingContext, JobAdInactivePagingProvider] = generatePaging({
    capability: ClientCapabilities.under(jobAdClientCapabilities, 'readInactivePage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
