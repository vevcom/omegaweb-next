'use client'
import { PayForReservationSubmitter } from './CabinBookingSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import PopUp from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import useAuthorizer from '@/hooks/useAuthorizer'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import type { CabinBookingReservation } from '@/components/Ledger/Modals/CabinBookingPaymentModal'
import type { LedgerTransactionPaymentMethod } from '@/components/Ledger/Modals/LedgerTransactionModal'

type Props = {
    reservation: CabinBookingReservation,
    /** The user the reservation is stored under, who pays for it, or undefined for a visitor. */
    userId: number | undefined,
    availableBalance?: number,
    customerSessionClientSecret?: string,
}

export default function PayForReservation({ reservation, userId, availableBalance, customerSessionClientSecret }: Props) {
    const canPayManually = useAuthorizer({ capability: paymentCapabilities.createManual }).authorized
    const availablePaymentMethods: LedgerTransactionPaymentMethod[] = userId === undefined
        ? ['STRIPE']
        : ['STRIPE', 'MANUAL']
    // A manual payment offered beside another way to pay bypasses it, so only one who may pay manually is offered it.
    const paymentMethods = availablePaymentMethods.length > 1
        ? availablePaymentMethods.filter(method => method !== 'MANUAL' || canPayManually)
        : availablePaymentMethods

    const { bookingId, secret, totalPrice } = reservation
    const amountFromBalance = availableBalance ? Math.min(availableBalance, totalPrice) : 0
    // The balance covers the price only once it gives something, so a price of 0 still asks how to pay.
    const covered = amountFromBalance > 0 && totalPrice - amountFromBalance <= 0

    const pay = Form.bind(PayForReservationSubmitter, {
        params: { bookingId, secret, paidById: userId, amountFromBalance },
        authorizerData: { booking: { userId: userId ?? null, secret }, providedSecret: secret, callerId: userId },
    })

    return <Form.Allowed submitter={pay}>
        <PopUp
            popUpKey="cabinBookingPaymentModal"
            customShowButton={(open) => <Button onClick={open} color="primary">Fullfør betaling</Button>}
        >
            <div className="w-[min(500px,calc(100svw-3rem))]">
                <h2>Betal for hyttebooking</h2>
                <Form.Form
                    submitter={pay}
                    props={{
                        bookingId,
                        totalPrice,
                        amountFromBalance,
                        covered,
                        paymentMethods,
                        chooses: paymentMethods.length > 1,
                        canPayManually,
                        customerSessionClientSecret,
                    }}
                    submitText="Betal og book"
                    refreshOnSuccess
                    closePopUpOnSuccess="cabinBookingPaymentModal"
                    defaultValues={{ provider: covered ? undefined : paymentMethods[0], manualFees: 0 }}
                />
            </div>
        </PopUp>
    </Form.Allowed>
}
