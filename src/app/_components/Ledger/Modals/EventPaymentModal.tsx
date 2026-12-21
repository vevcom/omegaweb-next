'use client'
import { ledgerMovementKinds } from './LedgerMovementKinds'
import CardPayment from './CardPayment'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import Checkbox from '@/components/UI/Checkbox'
import useAuthorizer from '@/hooks/useAuthorizer'
import { displayAmount } from '@/lib/currency/convert'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

type EventPaymentProps = {
    price: number,
    amountFromBalance: number,
    /** The balance pays the whole price, so nothing is paid by any other way. */
    coveredByBalance: boolean,
    paymentMethods: PaymentProvider[],
    chooses: boolean,
    canPayManually: boolean,
    customerSessionClientSecret: string | undefined,
}

const PayForRegistrationSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.createPayment,
    kinds: ledgerMovementKinds,
}, ({ Field, Show, Step }) => ({
    price,
    amountFromBalance,
    coveredByBalance,
    paymentMethods,
    chooses,
    canPayManually,
    customerSessionClientSecret,
}: EventPaymentProps) => <>
    <Form.Text><p>Dette arrangementet koster {displayAmount(price)}.</p></Form.Text>
    {!coveredByBalance && (chooses
        ? <Field kind="provider" name="provider" label="Betal med" providers={paymentMethods} />
        : <Field kind="hidden" name="provider" label="Betal med" />)}
    <Show field="provider" is="STRIPE">
        <CardPayment
            Step={Step}
            paymentOf={result => result.payment}
            amount={price - amountFromBalance}
            customerSessionClientSecret={customerSessionClientSecret}
        />
    </Show>
    <Show field="provider" is="MANUAL">
        {chooses && <Form.Text>
            <Checkbox name="iUseThisWithCare" required>Jeg bruker dette med omhu.</Checkbox>
        </Form.Text>}
        <Field kind="amount" name="manualFees" label="Avgifter" step={1} min={0} required />
        {canPayManually && <Field kind="optionalText" name="description" label="Kommentar" />}
    </Show>
    <Form.Text className="flex justify-between font-bold">
        <span>Totalt</span>
        <span>{displayAmount(price, false)}</span>
    </Form.Text>
    {amountFromBalance > 0 && <Form.Text className="flex justify-between text-base-content/80">
        <span>Fra kontosaldo</span>
        <span>-{displayAmount(amountFromBalance, false)}</span>
    </Form.Text>}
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
