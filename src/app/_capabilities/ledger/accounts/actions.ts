'use server'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createLedgerAccountAction = makeAction(ledgerAccountOperations.create)
export const readLedgerAccountPageAction = makeAction(ledgerAccountOperations.readPage)
export const updateLedgerAccountAction = makeAction(ledgerAccountOperations.update)
export const updateLedgerAccountAsAdminAction = makeAction(ledgerAccountOperations.updateAsAdmin)
