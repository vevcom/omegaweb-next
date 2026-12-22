'use client'

import { PayForRegistrationSubmitter } from './EventPaymentSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import useAuthorizer from '@/hooks/useAuthorizer'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

type Props = {
    eventId: number,
    variantId: number,
    userId: number,
    price: number,
    triggerLabel: ReactNode,
    availableBalance?: number,
    availablePaymentMethods?: PaymentProvider[],
    customerSessionClientSecret?: string,
}

export default function EventPaymentModal({
    eventId,
    variantId,
    userId,
    price,
    triggerLabel,
    availableBalance,
    availablePaymentMethods = ['STRIPE', 'MANUAL'],
    customerSessionClientSecret,
}: Props) {
    const canPayManually = useAuthorizer({ capability: paymentCapabilities.createManual }).authorized
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || canPayManually)
        : availablePaymentMethods
    const chooses = paymentMethods.length > 1

    const amountFromBalance = availableBalance ? Math.min(availableBalance, price) : 0
    // Only a balance that pays something covers the price, so a price of 0 is still asked a way to pay.
    const coveredByBalance = amountFromBalance > 0 && price - amountFromBalance <= 0

    const pay = Submitter.bind(PayForRegistrationSubmitter, { authorizerData: { userId, callerId: userId } })

    return <Form.Allowed submitter={pay}>
        <PopUp
            popUpKey="eventPaymentModal"
            customShowButton={(open) => <Button onClick={open} color="primary">{triggerLabel}</Button>}
        >
            <div className="w-[min(500px,calc(100svw-3rem))]">
                <h2>Betal for påmelding</h2>
                <Form.Form
                    submitter={Submitter.bind(pay, {
                        params: { userId, paidById: userId, eventId, variantId, amountFromBalance },
                    })}
                    props={{
                        price,
                        amountFromBalance,
                        coveredByBalance,
                        paymentMethods,
                        chooses,
                        canPayManually,
                        customerSessionClientSecret,
                    }}
                    submitText="Betal"
                    refreshOnSuccess
                    closePopUpOnSuccess="eventPaymentModal"
                    defaultValues={{ provider: coveredByBalance ? undefined : paymentMethods[0], manualFees: 0 }}
                />
            </div>
        </PopUp>
    </Form.Allowed>
}
