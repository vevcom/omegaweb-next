'use client'
import { PagingContext } from './PagingContext'
import { ledgerAccountClientCapabilities } from '@/capabilities/ledger/accounts/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const LedgerAccountPaging = PagingContext.fromCapability({
    capability: ClientCapabilities.under(ledgerAccountClientCapabilities, 'readPage'),
    getCursor: ({ lastElement: { createdAt, id } }) => ({ createdAt, id }),
})
