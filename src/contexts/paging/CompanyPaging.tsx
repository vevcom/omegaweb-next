'use client'
import { Paging } from './Paging'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const CompanyPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(companyClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
