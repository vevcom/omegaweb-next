'use client'
import { ledgerMovementKinds } from './LedgerMovementKinds'
import CardPayment from './CardPayment'
import { Form } from '@/components/Form/Declared/Form'
import Checkbox from '@/components/UI/Checkbox'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import type { LedgerTransactionPaymentMethod } from './LedgerTransactionModal'

type DepositProps = {
    paymentMethods: LedgerTransactionPaymentMethod[],
    chooses: boolean,
    canPayManually: boolean,
    customerSessionClientSecret: string | undefined,
}

export const CreateDepositSubmitter = Form.NewSubmitter({
    capability: ledgerMovementCapabilities.createDeposit,
    kinds: ledgerMovementKinds,
}, ({ Field, Show, Values, Step }) => ({
    paymentMethods,
    chooses,
    canPayManually,
    customerSessionClientSecret,
}: DepositProps) => <>
    <Field kind="amount" name="funds" label="Beløp" step={1} required />
    {chooses
        ? <Field kind="provider" name="provider" label="Betal med" providers={paymentMethods} />
        : <Field kind="hidden" name="provider" label="Betal med" />}
    <Show field="provider" is="STRIPE">
        <Values of={['funds']}>
            {([funds]) => <CardPayment
                Step={Step}
                paymentOf={deposit => deposit.payment}
                amount={funds}
                customerSessionClientSecret={customerSessionClientSecret}
            />}
        </Values>
    </Show>
    <Show field="provider" is="MANUAL">
        {chooses && <Form.Text>
            <Checkbox name="iUseThisWithCare" required>Jeg bruker dette med omhu.</Checkbox>
        </Form.Text>}
        <Field kind="amount" name="manualFees" label="Avgifter" step={1} min={0} required />
        {canPayManually && <Field kind="optionalText" name="description" label="Kommentar" />}
    </Show>
</>)

export const CreatePayoutSubmitter = Form.NewSubmitter({
    capability: ledgerMovementCapabilities.createPayout,
    kinds: ledgerMovementKinds,
}, ({ Field }) => <>
    <Field kind="amount" name="funds" label="Beløp" step={1} min={0} required />
    <Field kind="amount" name="fees" label="Avgifter" step={1} min={0} required />
    <Field kind="optionalText" name="description" label="Kommentar" />
</>)
