'use client'
import { PayForReservationSubmitter } from './CabinBookingSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import usePaymentMethods from '@/components/Ledger/Modals/usePaymentMethods'
import type { CabinBookingReservation } from './BookAndPay'

type Props = {
    reservation: CabinBookingReservation,
    /** The user the reservation is stored under, who pays for it, or undefined for a visitor. */
    userId: number | undefined,
    availableBalance?: number,
    customerSessionClientSecret?: string,
}

export default function PayForReservation({ reservation, userId, availableBalance, customerSessionClientSecret }: Props) {
    const methods = usePaymentMethods(userId === undefined ? ['STRIPE'] : ['STRIPE', 'MANUAL'])

    const { bookingId, secret, totalPrice } = reservation
    const amountFromBalance = availableBalance ? Math.min(availableBalance, totalPrice) : 0
    // The balance covers the price only once it gives something, so a price of 0 still asks how to pay.
    const covered = amountFromBalance > 0 && totalPrice - amountFromBalance <= 0

    const pay = Submitter.bind(PayForReservationSubmitter, {
        params: { bookingId, secret, paidById: userId, amountFromBalance },
        authorizerData: { booking: { userId: userId ?? null, secret }, providedSecret: secret, callerId: userId },
    })

    return <Form.Allowed submitter={pay}>
        <PopUp
            popUpKey="cabinBookingPaymentModal"
            modal={false}
            customShowButton={(open) => <Button onClick={open} color="primary">Fullfør betaling</Button>}
        >
            <div className="w-[min(500px,calc(100svw-3rem))]">
                <h2>Betal for hyttebooking</h2>
                <Form.Form
                    submitter={pay}
                    props={{
                        bookingId,
                        secret,
                        totalPrice,
                        amountFromBalance,
                        covered,
                        methods,
                        customerSessionClientSecret,
                    }}
                    submitText="Betal og book"
                    refreshOnSuccess
                    closePopUpOnSuccess="cabinBookingPaymentModal"
                    defaultValues={{ provider: covered ? undefined : methods.paymentMethods[0], manualFees: 0 }}
                />
            </div>
        </PopUp>
    </Form.Allowed>
}
