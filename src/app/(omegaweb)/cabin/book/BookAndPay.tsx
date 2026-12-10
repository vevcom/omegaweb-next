'use client'
import { FormInputSlot, inputName } from '@/components/Form/FormContext'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { confirmPayment, waitForSettledTransaction } from '@/components/Ledger/Modals/cardPaymentSettling'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import Checkbox from '@/components/UI/Checkbox'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import NumberInput from '@/components/UI/NumberInput'
import SubmitButton from '@/components/UI/SubmitButton'
import TextInput from '@/components/UI/TextInput'
import { PopUpContext } from '@/contexts/PopUp'
import useAuthorizer from '@/hooks/useAuthorizer'
import useSiteRouter from '@/hooks/useSiteRouter'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { createCabinBookingPaymentAction } from '@/capabilities/cabin/booking/actions'
import { convertAmount, displayAmount } from '@/lib/currency/convert'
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

const popUpKey = 'cabinBookingPaymentModal'

const cutOff: ErrorMessage[] = [{ message: 'Noe gikk galt. Prøv igjen.' }]

const paymentMethodNames: Record<PaymentProvider, string> = {
    STRIPE: 'Stripe',
    MANUAL: 'Manuell betaling',
}

/**
 * "Betal og book": the booking is reserved and paid for in one press. The reservation is made by
 * `getReservation`, and the payment by its action alone, since its rule's data, the booking's
 * secret, is made in the same press. By card, Stripe's element is submitted before anything is
 * sent, and the payment is confirmed and waited for until it has settled.
 */
export default function BookAndPay(props: Props) {
    return <PopUp
        popUpKey={popUpKey}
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
    paidById,
}: Props) {
    const canPayManually = useAuthorizer({ capability: paymentCapabilities.createManual }).authorized
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || canPayManually)
        : availablePaymentMethods

    const amountFromBalance = availableBalance ? Math.min(availableBalance, funds) : 0
    const shortfall = funds - amountFromBalance
    // The balance covers the price only once it gives something, so a price of 0 still asks how to pay.
    const coveredByBalance = amountFromBalance > 0 && shortfall <= 0

    const showChooser = !coveredByBalance && paymentMethods.length > 1

    const [selectedMethod, setSelectedMethod] = useState<PaymentProvider | undefined>(paymentMethods[0])
    const [manualFees, setManualFees] = useState('0')
    const [description, setDescription] = useState('')

    const resolvedMethod = selectedMethod && paymentMethods.includes(selectedMethod)
        ? selectedMethod
        : paymentMethods[0]
    const paymentMethod = coveredByBalance ? undefined : resolvedMethod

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

    return <form className="relative w-full" onSubmit={submit}>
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
                {paymentMethods.length > 1 && (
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
                {canPayManually && (
                    <TextInput
                        label="Kommentar"
                        name="description"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                    />
                )}
            </div>
        )}

        {slot(
            <div className="flex justify-between font-bold">
                <span>Totalt</span>
                <span>{displayAmount(funds, false)}</span>
            </div>
        )}
        {amountFromBalance > 0 && slot(
            <div className="flex justify-between text-base-content/80">
                <span>Fra kontosaldo</span>
                <span>-{displayAmount(amountFromBalance, false)}</span>
            </div>
        )}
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

        const refusal = await bookAndPay().catch(() => cutOff)
        setPending(false)
        if (refusal) {
            pressUnderWay.current = false
            setIssues(refusal)
            return
        }
        setSuccess(true)
        setTimeout(() => popUps?.remove(popUpKey), 2000)
        setTimeout(() => {
            pressUnderWay.current = false
            setSuccess(false)
            refresh()
        }, SUCCESS_FEEDBACK_TIME)
    }

    async function bookAndPay(): Promise<ErrorMessage[] | undefined> {
        if (paymentMethod === 'STRIPE' && stripePaymentRef.current) {
            const submitError = await stripePaymentRef.current.submit()
            if (submitError) return [{ message: submitError }]
        }

        const reserved = await getReservation()
        if (!reserved.success) return issuesOf(reserved)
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
                description: paymentMethod === 'MANUAL' && canPayManually ? (description || undefined) : undefined,
            },
        })
        if (!paid.success) return issuesOf(paid)

        const payment = paid.data.payment
        if (payment?.state !== 'PROCESSING') return undefined

        const confirmError = await confirmPayment(payment, stripePaymentRef.current)
        if (confirmError) return [{ message: confirmError }]

        const state = await waitForSettledTransaction(payment.id)
        if (state === 'FAILED' || state === 'CANCELED') return [{ message: 'Betalingen gikk ikke gjennom.' }]
        return undefined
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
    /** The user paying, or undefined for a visitor. */
    paidById: number | undefined,
}

/** What a refusal says, or that something went wrong when it says nothing. */
function issuesOf(refused: { error?: ErrorMessage[] }) {
    return refused.error ?? cutOff
}
