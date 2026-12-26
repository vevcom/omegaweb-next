'use server'
import { ledgerTransactionOperations } from '@/services/ledger/transactions/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const readLedgerTransactionPageAction = makeAction(ledgerTransactionOperations.readPage)
export const readLedgerTransactionStateByPaymentAction = makeAction(ledgerTransactionOperations.readStateByPayment)
export const cancelLedgerTransactionAction = makeAction(ledgerTransactionOperations.cancelOwn)
