'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'

export const CancelLedgerTransactionSubmitter = Form.Submitter({
    capability: ledgerTransactionCapabilities.cancelOwn,
})
