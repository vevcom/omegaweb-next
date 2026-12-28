'use client'
import { PagingContext } from './PagingContext'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const JobAdInactivePaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(jobAdClientCapabilities, 'readInactivePage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
