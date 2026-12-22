'use client'
import { ledgerMovementKinds } from './LedgerMovementKinds'
import CardPayment from './CardPayment'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import Checkbox from '@/components/UI/Checkbox'
import { displayAmount } from '@/lib/currency/convert'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import type { PaymentProvider } from '@/prisma-generated-pn-types'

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

export const PayForRegistrationSubmitter = Submitter.fromCapability({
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
