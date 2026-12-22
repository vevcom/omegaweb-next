'use client'
import { generatePaging } from './PagingGenerator'
import { ledgerAccountClientCapabilities } from '@/capabilities/ledger/accounts/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const [LedgerAccountPagingContext, LedgerAccountPagingProvider] = generatePaging({
    capability: ClientCapabilities.under(ledgerAccountClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
