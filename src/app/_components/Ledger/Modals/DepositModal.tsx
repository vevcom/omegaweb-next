'use client'

import { CreateDepositSubmitter } from './LedgerMovementSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import useAuthorizer from '@/hooks/useAuthorizer'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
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
    const canPayManually = useAuthorizer({ capability: paymentCapabilities.createManual }).authorized
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || canPayManually)
        : availablePaymentMethods
    const chooses = paymentMethods.length > 1

    return <PopUp
        popUpKey="depositModal"
        customShowButton={(open) => <Button onClick={open} color="primary">Sett inn</Button>}
    >
        <div className="w-[min(500px,calc(100svw-3rem))]">
            <h2>Nytt innskudd</h2>
            <Form.Form
                submitter={Submitter.bind(CreateDepositSubmitter, {
                    params: { ledgerAccountId, paidById },
                    authorizerData: { accounts: [ownership], callerId: paidById },
                })}
                props={{ paymentMethods, chooses, canPayManually, customerSessionClientSecret }}
                submitText="Sett inn"
                refreshOnSuccess
                closePopUpOnSuccess="depositModal"
                defaultValues={{ funds: STRIPE_MINIMUM_PAYMENT_AMOUNT, provider: paymentMethods[0], manualFees: 0 }}
            />
        </div>
    </PopUp>
}
