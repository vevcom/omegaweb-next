'use client'
import { generatePaging } from './PagingGenerator'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'

export const [CompanyPagingContext, CompanyPagingProvider] = generatePaging({
    capability: companyCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
