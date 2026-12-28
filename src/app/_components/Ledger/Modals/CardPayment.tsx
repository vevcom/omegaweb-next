'use client'

import { confirmPayment, waitForSettledTransaction } from './cardPaymentSettling'
import { Form } from '@/components/Form/Form'
import { lazy, useRef } from 'react'
import type { ReactNode } from 'react'
import type { Awaitable } from '@/lib/awaitable'
import type { ExpandedPayment } from '@/services/ledger/payments/types'
import type { StripePaymentRef } from '@/components/Stripe/StripePayment'

// Stripe is loaded only once a card is offered.
const StripePayment = lazy(() => import('@/components/Stripe/StripePayment'))
const StripeProvider = lazy(() => import('@/components/Stripe/StripeProvider'))

type Props<Result> = {
    Step: (props: CardSteps<Result>) => ReactNode,
    paymentOf: (result: Result) => ExpandedPayment | null,
    amount?: number,
    customerSessionClientSecret?: string,
    /** The secret of the cabin booking paid for, by which a visitor may read how the payment went. */
    bookingSecret?: string,
}

type CardSteps<Result> = {
    beforeSave: () => Awaitable<string | void>,
    afterSave: (result: Result) => Awaitable<string | void>,
}

/**
 * Stripe's card element, placed in the form of a payment with that form's `Step`. Before the save the
 * element is submitted, and after it the payment `paymentOf` reads from what the action gave is
 * confirmed with its client secret and waited for until it has settled. Each refuses with the message
 * Stripe or the wait gives. A wait that runs out lets the save through, since the webhook settles the
 * payment later.
 */
export default function CardPayment<Result>({
    Step,
    paymentOf,
    amount,
    customerSessionClientSecret,
    bookingSecret,
}: Props<Result>) {
    const element = useRef<StripePaymentRef>(null)

    return <>
        <Step beforeSave={submitElement} afterSave={confirmAndSettle} />
        <Form.Text>
            <StripeProvider mode="payment" amount={amount} customerSessionClientSecret={customerSessionClientSecret}>
                <StripePayment ref={element} />
            </StripeProvider>
        </Form.Text>
    </>

    // Stripe's submit is called before anything is awaited, so it runs in the press that submitted.
    async function submitElement() {
        const refusal = await element.current?.submit()
        return refusal ?? undefined
    }

    async function confirmAndSettle(result: Result) {
        const payment = paymentOf(result)
        if (payment?.state !== 'PROCESSING') return undefined

        const refusal = await confirmPayment(payment, element.current)
        if (refusal) return refusal

        const state = await waitForSettledTransaction(payment.id, bookingSecret)
        if (state === 'FAILED' || state === 'CANCELED') return 'Betalingen gikk ikke gjennom.'
        return undefined
    }
}
