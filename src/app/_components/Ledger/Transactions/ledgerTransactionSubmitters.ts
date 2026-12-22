'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { ledgerTransactionCapabilities } from '@/capabilities/ledger/transactions/capabilities'

export const CancelLedgerTransactionSubmitter = Submitter.fromCapability({
    capability: ledgerTransactionCapabilities.cancelOwn,
})
