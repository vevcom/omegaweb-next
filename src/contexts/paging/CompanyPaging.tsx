'use client'
import { PagingContext } from './PagingContext'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const CompanyPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(companyClientCapabilities, 'readPage'),
    getCursor: ({ lastElement: { sponsorTier, id } }) => ({ sponsorTier, id }),
})
