'use client'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const ledgerAccountClientCapabilities = ClientCapabilities.from(ledgerAccountCapabilities)
