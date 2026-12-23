import '@ow-server-only'
import { ledgerTransactionCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'

export const ledgerTransactionServerCapabilities = ServerCapabilities.from(
    ledgerTransactionCapabilities,
    ledgerTransactionOperations,
)
