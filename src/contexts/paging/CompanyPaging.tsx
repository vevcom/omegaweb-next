'use client'
import { generatePaging } from './PagingGenerator'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [CompanyPagingContext, CompanyPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(companyClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
