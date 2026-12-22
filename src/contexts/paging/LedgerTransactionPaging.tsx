'use client'
import { Paging } from './Paging'
import { ledgerTransactionClientCapabilities } from '@/capabilities/ledger/transactions/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const LedgerTransactionPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(ledgerTransactionClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
