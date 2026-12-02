'use client'
import { ledgerMovementKinds } from './LedgerMovementKinds'
import { Form } from '@/components/Form/Declared/Form'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'

export const {
    Submitter: CreateDepositSubmitter,
    Field: CreateDepositField,
    Show: CreateDepositShow,
    Values: CreateDepositValues,
    Step: CreateDepositStep,
} = Form.Submitter({
    capability: ledgerMovementCapabilities.createDeposit,
    kinds: ledgerMovementKinds,
})

export const { Submitter: CreatePayoutSubmitter, Field: CreatePayoutField } = Form.Submitter({
    capability: ledgerMovementCapabilities.createPayout,
    kinds: ledgerMovementKinds,
})
