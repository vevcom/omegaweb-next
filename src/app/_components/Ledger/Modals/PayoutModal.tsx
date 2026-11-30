'use client'

import LedgerTransactionModal from './LedgerTransactionModal'
import NumberInput from '@/components/UI/NumberInput'
import { convertAmount } from '@/lib/currency/convert'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import useAction from '@/hooks/useAction'
import { useState } from 'react'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
}

export default function PayoutModal({ ledgerAccountId, ownership }: Props) {
    const createPayout = useAction(ledgerMovementCapabilities.createPayout, { authorizerData: { accounts: [ownership] } })
    const [funds, setFunds] = useState(0)

    return <LedgerTransactionModal
        popUpKey="payoutModal"
        triggerLabel="Registrer utbetaling"
        title="Ny utbetaling"
        submitText="Registrer utbetaling"
        funds={funds}
        showTotal={false}
        availablePaymentMethods={['MANUAL']}
        refreshOnSuccess
        onSubmitAction={({ manualFees, description }) => createPayout.run({
            params: {
                ledgerAccountId,
                funds,
                fees: manualFees ?? 0,
                description,
            }
        })}
    >
        <NumberInput
            label="Beløp"
            name="funds"
            step={1}
            min={0}
            defaultValue={0}
            onChange={e => setFunds(convertAmount(e.target.value))}
            required
        />
    </LedgerTransactionModal>
}
