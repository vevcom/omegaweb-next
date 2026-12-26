import '@ow-server-only'
import { ledgerAccountCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'

export const ledgerAccountServerCapabilities = ServerCapabilities.from(
    ledgerAccountCapabilities,
    ledgerAccountOperations,
)
