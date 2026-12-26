import {
    cancelLedgerTransactionAction,
    readLedgerTransactionPageAction,
    readLedgerTransactionStateByPaymentAction,
} from './actions'
import { ledgerTransactionContract } from '@/services/ledger/transactions/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const ledgerTransactionCapabilities = defineCapabilities(ledgerTransactionContract, {
    readPage: readLedgerTransactionPageAction,
    readStateByPayment: readLedgerTransactionStateByPaymentAction,
    cancelOwn: cancelLedgerTransactionAction,
})
