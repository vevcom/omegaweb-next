'use client'
import { ledgerMovementKinds } from './LedgerMovementKinds'
import CardPayment from './CardPayment'
import { PaymentFields, PaymentTotals } from './PaymentFields'
import { texts } from './texts'
import usePaymentMethods from './usePaymentMethods'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import PickedText from '@/components/UI/PickedText'
import { displayAmount } from '@/lib/currency/convert'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import type { PaymentMethods } from './usePaymentMethods'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

type EventPaymentProps = {
    price: number,
    amountFromBalance: number,
    /** The balance pays the whole price, so nothing is paid by any other way. */
    coveredByBalance: boolean,
    methods: PaymentMethods,
    customerSessionClientSecret: string | undefined,
}

const PayForRegistrationSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.createPayment,
    kinds: ledgerMovementKinds,
}, ({ Field, Show, Step }) => ({
    price,
    amountFromBalance,
    coveredByBalance,
    methods,
    customerSessionClientSecret,
}: EventPaymentProps) => <>
    <Form.Text><p><PickedText>{texts.eventCosts(displayAmount(price))}</PickedText></p></Form.Text>
    <PaymentFields members={{ Field, Show }} methods={methods} covered={coveredByBalance} card={<CardPayment
        Step={Step}
        paymentOf={result => result.payment}
        amount={price - amountFromBalance}
        customerSessionClientSecret={customerSessionClientSecret}
    />} />
    <PaymentTotals price={price} amountFromBalance={amountFromBalance} />
</>)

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
    const pickText = usePickText()
    const methods = usePaymentMethods(availablePaymentMethods)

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
                <h2>{pickText(texts.payForRegistration)}</h2>
                <Form.Form
                    submitter={Submitter.bind(pay, {
                        params: { userId, paidById: userId, eventId, variantId, amountFromBalance },
                    })}
                    props={{
                        price,
                        amountFromBalance,
                        coveredByBalance,
                        methods,
                        customerSessionClientSecret,
                    }}
                    submitText={texts.pay}
                    refreshOnSuccess
                    closePopUpOnSuccess="eventPaymentModal"
                    defaultValues={{ provider: coveredByBalance ? undefined : methods.paymentMethods[0], manualFees: 0 }}
                />
            </div>
        </PopUp>
    </Form.Allowed>
}
