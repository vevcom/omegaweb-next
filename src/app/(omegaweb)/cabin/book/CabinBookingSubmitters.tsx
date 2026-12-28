'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import CardPayment from '@/components/Ledger/Modals/CardPayment'
import { PaymentFields, PaymentTotals } from '@/components/Ledger/Modals/PaymentFields'
import { ledgerMovementKinds } from '@/components/Ledger/Modals/LedgerMovementKinds'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { displayAmount } from '@/lib/currency/convert'
import { ledgerAccountName } from '@/services/ledger/accounts/ledgerAccountName'
import type { PaymentMethods } from '@/components/Ledger/Modals/usePaymentMethods'
import type { LedgerAccount } from '@/prisma-generated-pn-types'

export const ConnectCabinToLedgerSubmitter = Submitter.fromCapability(
    { capability: cabinBookingCapabilities.connectToLedgerAccount },
    ({ Field }) => ({ ledgerAccounts }: { ledgerAccounts: Pick<LedgerAccount, 'id' | 'name'>[] }) => <Field
        kind="select"
        name="ledgerAccountId"
        label="Konto"
        options={ledgerAccounts.map(account => ({
            label: ledgerAccountName(account),
            value: account.id,
        }))}
    />,
)

export const PayForReservationSubmitter = Submitter.fromCapability({
    capability: cabinBookingCapabilities.createPayment,
    kinds: ledgerMovementKinds,
}, ({ Field, Show, Step }) => ({
    bookingId,
    secret,
    totalPrice,
    amountFromBalance,
    covered,
    methods,
    customerSessionClientSecret,
}: PayForReservationProps) => <>
    <Form.Text><p>Reservasjon #{bookingId}</p></Form.Text>
    <Form.Text><p>Totalt for oppholdet: {displayAmount(totalPrice)}</p></Form.Text>
    <PaymentFields members={{ Field, Show }} methods={methods} covered={covered} card={<CardPayment
        Step={Step}
        paymentOf={paid => paid.payment}
        amount={totalPrice - amountFromBalance}
        customerSessionClientSecret={customerSessionClientSecret}
        bookingSecret={secret}
    />} />
    <PaymentTotals price={totalPrice} amountFromBalance={amountFromBalance} />
</>)

export const ReleaseReservationSubmitter = Submitter.fromCapability(
    { capability: cabinBookingCapabilities.releaseReservation },
    ({ Step }) => ({ onReleased }: { onReleased: () => void }) => <Step afterSave={onReleased} />,
)

type PayForReservationProps = {
    bookingId: number,
    secret: string,
    totalPrice: number,
    amountFromBalance: number,
    covered: boolean,
    methods: PaymentMethods,
    customerSessionClientSecret: string | undefined,
}

