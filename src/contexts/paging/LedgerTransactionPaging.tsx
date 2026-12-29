'use client'
import { PagingContext } from './PagingContext'
import { ledgerTransactionClientCapabilities } from '@/capabilities/ledger/transactions/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const LedgerTransactionPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(ledgerTransactionClientCapabilities, 'readPage'),
    getCursor: ({ lastElement: { createdAt, id } }) => ({ createdAt, id }),
})
