'use client'
import { generatePaging } from './PagingGenerator'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'

export const [LedgerTransactionPagingContext, LedgerTransactionPagingProvider] = generatePaging({
    capability: ledgerTransactionCapabilities.readPage,
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
