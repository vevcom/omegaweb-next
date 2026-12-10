'use client'
import { Form } from '@/components/Form/Declared/Form'
import CardPayment from '@/components/Ledger/Modals/CardPayment'
import { ledgerMovementKinds } from '@/components/Ledger/Modals/LedgerMovementKinds'
import Checkbox from '@/components/UI/Checkbox'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { displayAmount } from '@/lib/currency/convert'
import type { LedgerTransactionPaymentMethod } from '@/components/Ledger/Modals/LedgerTransactionModal'
import type { LedgerAccount } from '@/prisma-generated-pn-types'

export const ConnectCabinToLedgerSubmitter = Form.Submitter(
    { capability: cabinBookingCapabilities.connectToLedgerAccount },
    ({ Field }) => ({ ledgerAccounts }: { ledgerAccounts: Pick<LedgerAccount, 'id' | 'name'>[] }) => <Field
        kind="select"
        name="ledgerAccountId"
        label="Konto"
        options={ledgerAccounts.map(account => ({
            label: account.name ?? `Konto ${account.id}`,
            value: account.id,
        }))}
    />,
)

export const PayForReservationSubmitter = Form.Submitter({
    capability: cabinBookingCapabilities.createPayment,
    kinds: ledgerMovementKinds,
}, ({ Field, Show, Step }) => ({
    bookingId,
    totalPrice,
    amountFromBalance,
    covered,
    paymentMethods,
    chooses,
    canPayManually,
    customerSessionClientSecret,
}: PayForReservationProps) => <>
    <Form.Text><p>Reservasjon #{bookingId}</p></Form.Text>
    <Form.Text><p>Totalt for oppholdet: {displayAmount(totalPrice)}</p></Form.Text>
    {!covered && (chooses
        ? <Field kind="provider" name="provider" label="Betal med" providers={paymentMethods} />
        : <Field kind="hidden" name="provider" label="Betal med" />)}
    <Show field="provider" is="STRIPE">
        <CardPayment
            Step={Step}
            paymentOf={paid => paid.payment}
            amount={totalPrice - amountFromBalance}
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
        <span>{displayAmount(totalPrice, false)}</span>
    </Form.Text>
    {amountFromBalance > 0 && <Form.Text className="flex justify-between text-base-content/80">
        <span>Fra kontosaldo</span>
        <span>-{displayAmount(amountFromBalance, false)}</span>
    </Form.Text>}
</>)

export const ReleaseReservationSubmitter = Form.Submitter(
    { capability: cabinBookingCapabilities.releaseReservation },
    ({ Step }) => ({ onReleased }: { onReleased: () => void }) => <Step afterSave={onReleased} />,
)

type PayForReservationProps = {
    bookingId: number,
    totalPrice: number,
    amountFromBalance: number,
    covered: boolean,
    paymentMethods: LedgerTransactionPaymentMethod[],
    chooses: boolean,
    canPayManually: boolean,
    customerSessionClientSecret: string | undefined,
}

