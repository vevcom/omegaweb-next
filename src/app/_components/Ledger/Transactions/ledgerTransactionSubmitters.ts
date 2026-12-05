'use client'
import { Form } from '@/components/Form/Declared/Form'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'

export const CancelLedgerTransactionSubmitter = Form.NewSubmitter({
    capability: ledgerTransactionCapabilities.cancelOwn,
})
