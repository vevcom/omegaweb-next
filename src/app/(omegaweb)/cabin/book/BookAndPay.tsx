'use client'
import { FormInputSlot, inputName } from '@/components/Form/FormContext'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { confirmPayment, waitForSettledTransaction } from '@/components/Ledger/Modals/cardPaymentSettling'
import { PaymentTotals } from '@/components/Ledger/Modals/PaymentFields'
import usePaymentMethods from '@/components/Ledger/Modals/usePaymentMethods'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import Checkbox from '@/components/UI/Checkbox'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import NumberInput from '@/components/UI/NumberInput'
import SubmitButton from '@/components/UI/SubmitButton'
import TextInput from '@/components/UI/TextInput'
import { PopUpContext } from '@/contexts/PopUp'
import useSiteRouter from '@/hooks/useSiteRouter'
import { createCabinBookingPaymentAction } from '@/capabilities/cabin/booking/actions'
import { convertAmount, displayAmount } from '@/lib/currency/convert'
import { actionErrorMessages, createActionError } from '@/services/actionError'
import { Children, lazy, useContext, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { Awaitable } from '@/lib/awaitable'
import type { ActionReturn } from '@/services/actionTypes'
import type { ErrorMessage } from '@/services/error'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { StripePaymentRef } from '@/components/Stripe/StripePayment'

// Avoid loading the Stripe components until they are needed
const StripePayment = lazy(() => import('@/components/Stripe/StripePayment'))
const StripeProvider = lazy(() => import('@/components/Stripe/StripeProvider'))

export const bookAndPayPopUpKey = 'cabinBookingPaymentModal'

const paymentMethodNames: Record<PaymentProvider, string> = {
    STRIPE: 'Stripe',
    MANUAL: 'Manuell betaling',
}

/**
 * "Betal og book": the booking is reserved and paid for in one press. The reservation is made by
 * `getReservation`, and the payment by its action alone, since its authorizer's data, the booking's
 * secret, is made in the same press. By card, Stripe's element is submitted before anything is
 * sent, and the payment is confirmed and waited for until it has settled.
 */
export default function BookAndPay(props: Props) {
    return <PopUp
        popUpKey={bookAndPayPopUpKey}
        modal={false}
        customShowButton={(open) => <Button onClick={open} color="primary">Betal og book</Button>}
    >
        <div className="w-[min(500px,calc(100svw-3rem))]">
            <h2>Betal for hyttebooking</h2>
            <BookAndPayForm {...props} />
        </div>
    </PopUp>
}

/** Mounted with the pop-up, so what it holds starts over each time the pop-up is opened. */
function BookAndPayForm({
    children,
    funds,
    availableBalance,
    availablePaymentMethods,
    customerSessionClientSecret,
    getReservation,
    onReservationCreated,
    onBooked,
    paidById,
}: Props) {
    const { paymentMethods, chooses, allowed } = usePaymentMethods(availablePaymentMethods)

    const amountFromBalance = availableBalance ? Math.min(availableBalance, funds) : 0
    const shortfall = funds - amountFromBalance
    // The balance covers the price only once it gives something, so a price of 0 still asks how to pay.
    const coveredByBalance = amountFromBalance > 0 && shortfall <= 0

    const showChooser = !coveredByBalance && chooses

    const [selectedMethod, setSelectedMethod] = useState<PaymentProvider | undefined>(paymentMethods[0])
    const [manualFees, setManualFees] = useState('0')
    const [description, setDescription] = useState('')

    const resolvedMethod = selectedMethod && paymentMethods.includes(selectedMethod)
        ? selectedMethod
        : paymentMethods[0]
    const paymentMethod = coveredByBalance ? undefined : resolvedMethod

    const formRef = useRef<HTMLFormElement>(null)
    const stripePaymentRef = useRef<StripePaymentRef>(null)

    const [pending, setPending] = useState(false)
    const [success, setSuccess] = useState(false)
    const [issues, setIssues] = useState<ErrorMessage[]>([])
    const pressUnderWay = useRef(false)
    const popUps = useContext(PopUpContext)
    const { refresh } = useSiteRouter()

    const inputs = Children.toArray(children)
    const inputNames = inputs.map(inputName)
    const issuesAt = (name: string | undefined) => (name ? issues.filter(issue => issue.path?.[0] === name) : [])
    const generalIssues = issues.filter(issue => {
        const name = issue.path?.[0]
        return typeof name !== 'string' || !inputNames.includes(name)
    })
    const slot = (input: ReactNode) => <FormInputSlot input={input} errors={[]} pending={pending} />

    return <form ref={formRef} className="relative w-full" onSubmit={submit}>
        {inputs.map((input, index) => (
            <FormInputSlot key={index} input={input} errors={issuesAt(inputNames[index])} pending={pending} />
        ))}
        {slot(<p>Totalt for oppholdet: {displayAmount(funds)}</p>)}

        {showChooser && resolvedMethod && slot(
            <div className="flex flex-col">
                <span className="text-s mb-2 text-base-content/80">Betal med</span>
                <HorizontalSelector
                    name="paymentMethod"
                    value={resolvedMethod}
                    onChange={setSelectedMethod}
                    options={paymentMethods.map(method => ({
                        value: method,
                        label: paymentMethodNames[method],
                    }))}
                />
            </div>
        )}

        {paymentMethod === 'STRIPE' && slot(
            <StripeProvider
                mode="payment"
                amount={shortfall}
                customerSessionClientSecret={customerSessionClientSecret}
            >
                <StripePayment ref={stripePaymentRef} />
            </StripeProvider>
        )}

        {paymentMethod === 'MANUAL' && slot(
            <div className="flex flex-col gap-2">
                {chooses && (
                    <Checkbox name="iUseThisWithCare" required>Jeg bruker dette med omhu.</Checkbox>
                )}
                <NumberInput
                    label="Avgifter"
                    name="manualFees"
                    step={1}
                    min={0}
                    value={manualFees}
                    onChange={e => setManualFees(e.target.value)}
                    required
                />
                {allowed.payManually.authorized && (
                    <TextInput
                        label="Kommentar"
                        name="description"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                    />
                )}
            </div>
        )}

        <PaymentTotals price={funds} amountFromBalance={amountFromBalance} />
        <SubmitButton color="primary" success={success} generalErrors={generalIssues} pending={pending} className="m-0">
            Betal og book
        </SubmitButton>
    </form>

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        // The wait is shown only once React has rendered, so a second press before then, or one while the check mark
        // shows, would reserve and pay again.
        if (pressUnderWay.current) return
        pressUnderWay.current = true
        setPending(true)
        setIssues([])

        const booked = await bookAndPay().catch(() => createActionError('UNKNOWN ERROR'))
        setPending(false)
        if (!booked.success) {
            pressUnderWay.current = false
            setIssues(actionErrorMessages(booked))
            return
        }
        setSuccess(true)
        // Told as the pop-up closes and not before, since the page may then take the pop-up away with its check mark.
        setTimeout(() => {
            // Closed by hand, the pop-up open now is that of another booking.
            if (formRef.current) popUps?.remove(bookAndPayPopUpKey)
            onBooked(booked.data.bookingId)
        }, 2000)
        setTimeout(() => {
            pressUnderWay.current = false
            setSuccess(false)
            refresh()
        }, SUCCESS_FEEDBACK_TIME)
    }

    async function bookAndPay(): Promise<ActionReturn<CabinBookingReservation>> {
        if (paymentMethod === 'STRIPE' && stripePaymentRef.current) {
            const submitError = await stripePaymentRef.current.submit()
            if (submitError) return createActionError('BAD PARAMETERS', submitError)
            // Without its pop-up the card cannot be confirmed, so nothing is reserved for it.
            if (!formRef.current) return createActionError('BAD PARAMETERS')
        }

        const reserved = await getReservation()
        if (!reserved.success) return reserved
        const reservation = reserved.data
        onReservationCreated(reservation)

        const paid = await createCabinBookingPaymentAction({
            params: {
                bookingId: reservation.bookingId,
                secret: reservation.secret,
                paidById,
                amountFromBalance,
            },
        }, {
            data: {
                provider: paymentMethod,
                manualFees: paymentMethod === 'MANUAL' ? convertAmount(manualFees) : 0,
                description: paymentMethod === 'MANUAL' && allowed.payManually.authorized
                    ? (description || undefined)
                    : undefined,
            },
        })
        if (!paid.success) return paid

        const payment = paid.data.payment
        if (payment?.state !== 'PROCESSING') return reserved

        const confirmError = await confirmPayment(payment, stripePaymentRef.current)
        if (confirmError) return createActionError('BAD PARAMETERS', confirmError)

        const state = await waitForSettledTransaction(payment.id, reservation.secret)
        if (state === 'FAILED' || state === 'CANCELED') {
            return createActionError('BAD PARAMETERS', 'Betalingen gikk ikke gjennom.')
        }
        return reserved
    }
}

export type CabinBookingReservation = {
    bookingId: number,
    secret: string,
    totalPrice: number,
    expiresAt: Date,
}

type Props = {
    /** The contact inputs, each shown with the errors its name is refused with. */
    children: ReactNode,
    funds: number,
    availableBalance?: number,
    availablePaymentMethods: PaymentProvider[],
    customerSessionClientSecret?: string,
    /** Reserves the booking to pay for, or gives the one reserved for an earlier press of the same inputs. */
    getReservation: () => Awaitable<ActionReturn<CabinBookingReservation>>,
    onReservationCreated: (reservation: CabinBookingReservation) => void,
    /** Called as the pop-up closes after a booking that went through. */
    onBooked: (bookingId: number) => void,
    /** The user paying, or undefined for a visitor. */
    paidById: number | undefined,
}
