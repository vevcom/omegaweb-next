'use client'
import { Paging } from './Paging'
import { jobAdClientCapabilities } from '@/capabilities/careers/jobAds/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const JobAdInactivePaging = Paging.fromCapability({
    capability: ClientCapabilities.under(jobAdClientCapabilities, 'readInactivePage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
