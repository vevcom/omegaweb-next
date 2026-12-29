'use client'

import { CreateDepositSubmitter } from './LedgerMovementSubmitters'
import usePaymentMethods from './usePaymentMethods'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import { STRIPE_MINIMUM_PAYMENT_AMOUNT } from '@/services/ledger/payments/constants'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { LedgerAccountOwnership } from '@/services/ledger/accounts/ownership'

type Props = {
    ledgerAccountId: number,
    ownership: LedgerAccountOwnership,
    /** The user depositing, who pays at the checkout. */
    paidById: number,
    customerSessionClientSecret?: string,
    availablePaymentMethods?: PaymentProvider[],
}

export default function DepositModal({
    ledgerAccountId,
    ownership,
    paidById,
    customerSessionClientSecret,
    availablePaymentMethods = ['STRIPE', 'MANUAL'],
}: Props) {
    const methods = usePaymentMethods(availablePaymentMethods)

    return <PopUp
        popUpKey="depositModal"
        modal={false}
        customShowButton={(open) => <Button onClick={open} color="primary">Sett inn</Button>}
    >
        <div className="w-[min(500px,calc(100svw-3rem))]">
            <h2>Nytt innskudd</h2>
            <Form.Form
                submitter={Submitter.bind(CreateDepositSubmitter, {
                    params: { ledgerAccountId, paidById },
                    authorizerData: { accounts: [ownership], callerId: paidById },
                })}
                props={{ methods, customerSessionClientSecret }}
                submitText="Sett inn"
                refreshOnSuccess
                closePopUpOnSuccess="depositModal"
                defaultValues={{ funds: STRIPE_MINIMUM_PAYMENT_AMOUNT, provider: methods.paymentMethods[0], manualFees: 0 }}
            />
        </div>
    </PopUp>
}
