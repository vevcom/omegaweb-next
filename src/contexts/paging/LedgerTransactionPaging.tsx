'use client'
import { generatePaging } from './PagingGenerator'
import { ledgerTransactionClientCapabilities } from '@/capabilities/ledger/transactions/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [LedgerTransactionPagingContext, LedgerTransactionPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(ledgerTransactionClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
