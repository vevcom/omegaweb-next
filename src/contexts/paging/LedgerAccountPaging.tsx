'use client'
import { generatePaging } from './PagingGenerator'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'

export const [LedgerAccountPagingContext, LedgerAccountPagingProvider] = generatePaging({
    capability: ledgerAccountCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
