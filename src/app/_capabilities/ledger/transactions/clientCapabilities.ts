'use client'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const ledgerTransactionClientCapabilities = ClientCapabilities.from(ledgerTransactionCapabilities)
