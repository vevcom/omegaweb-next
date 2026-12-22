'use client'
import { Paging } from './Paging'
import { ledgerAccountClientCapabilities } from '@/capabilities/ledger/accounts/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const LedgerAccountPaging = Paging.fromCapability({
    capability: ClientCapabilities.under(ledgerAccountClientCapabilities, 'readPage'),
    getCursor: ({ lastElement }) => ({ id: lastElement.id }),
})
