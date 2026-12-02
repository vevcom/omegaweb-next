import {
    createLedgerAccountAction,
    readLedgerAccountPageAction,
    updateLedgerAccountAction,
    updateLedgerAccountAsAdminAction,
} from './actions'
import { ledgerAccountContract } from '@/services/ledger/accounts/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const ledgerAccountCapabilities = defineCapabilities(ledgerAccountContract, {
    create: createLedgerAccountAction,
    readPage: readLedgerAccountPageAction,
    update: updateLedgerAccountAction,
    updateAsAdmin: updateLedgerAccountAsAdminAction,
})
