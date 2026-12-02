'use client'
import { ledgerAccountKinds } from './LedgerAccountKinds'
import { Form } from '@/components/Form/Declared/Form'
import { ledgerAccountCapabilities } from '@/capabilities/ledger/accounts/capabilities'

export const { Submitter: CreateLedgerAccountSubmitter, Field: CreateLedgerAccountField } = Form.Submitter({
    capability: ledgerAccountCapabilities.create,
})

export const { Submitter: UpdateLedgerAccountSubmitter, Field: UpdateLedgerAccountField } = Form.Submitter({
    capability: ledgerAccountCapabilities.update,
})

export const {
    Submitter: UpdateLedgerAccountAsAdminSubmitter,
    Field: UpdateLedgerAccountAsAdminField,
} = Form.Submitter({
    capability: ledgerAccountCapabilities.updateAsAdmin,
    kinds: ledgerAccountKinds,
})
