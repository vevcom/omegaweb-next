'use client'

import LedgerTransactionModal from './LedgerTransactionModal'
import NumberInput from '@/components/UI/NumberInput'
import { convertAmount } from '@/lib/currency/convert'
import { STRIPE_MINIMUM_PAYMENT_AMOUNT } from '@/services/ledger/payments/constants'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import useAction from '@/hooks/useAction'
import { useState } from 'react'
import type { LedgerTransactionPaymentMethod } from './LedgerTransactionModal'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    /** The user depositing, who pays at the checkout. */
    paidById: number,
    customerSessionClientSecret?: string,
    availablePaymentMethods?: LedgerTransactionPaymentMethod[],
}

export default function DepositModal({
    ledgerAccountId,
    ownership,
    paidById,
    customerSessionClientSecret,
    availablePaymentMethods,
}: Props) {
    // Owed a submitter: a card deposit submits Stripe's element before its save and confirms the
    // payment after it, a step around the save a submitter cannot run yet, and a manual deposit
    // shares this modal.
    const createDeposit = useAction(ledgerMovementCapabilities.createDeposit, {
        authorizerData: { accounts: [ownership], callerId: paidById },
    })
    const [funds, setFunds] = useState(STRIPE_MINIMUM_PAYMENT_AMOUNT)

    return <LedgerTransactionModal
        popUpKey="depositModal"
        triggerLabel="Sett inn"
        title="Nytt innskudd"
        submitText="Sett inn"
        funds={funds}
        showTotal={false}
        availablePaymentMethods={availablePaymentMethods ?? ['STRIPE', 'MANUAL']}
        customerSessionClientSecret={customerSessionClientSecret}
        refreshOnSuccess
        onSubmitAction={({ paymentMethod, manualFees, description }) => createDeposit.run({
            params: { ledgerAccountId },
            data: {
                paidById,
                funds,
                provider: paymentMethod!,
                manualFees: manualFees ?? 0,
                description,
            }
        })}
    >
        <NumberInput
            label="Beløp"
            name="funds"
            step={1}
            // No min here: the minimum only applies when paying by card, and which payment
            // method ends up selected isn't known at this point (see LedgerTransactionModal,
            // which renders this input before its own payment-method state exists). The backend
            // is the actual authority and gives a clear error if a card deposit is too small.
            defaultValue={funds / 100}
            onChange={e => setFunds(convertAmount(e.target.value))}
            required
        />
    </LedgerTransactionModal>
}
