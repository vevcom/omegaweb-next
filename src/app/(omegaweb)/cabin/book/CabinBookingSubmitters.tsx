'use client'
import { Form } from '@/components/Form/Declared/Form'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import type { LedgerAccount } from '@/prisma-generated-pn-types'

export const ConnectCabinToLedgerSubmitter = Form.Submitter(
    { capability: cabinBookingCapabilities.connectToLedgerAccount },
    ({ Field }) => ({ ledgerAccounts }: { ledgerAccounts: Pick<LedgerAccount, 'id' | 'name'>[] }) => <Field
        kind="select"
        name="ledgerAccountId"
        label="Konto"
        options={ledgerAccounts.map(account => ({
            label: account.name ?? `Konto ${account.id}`,
            value: account.id,
        }))}
    />,
)
