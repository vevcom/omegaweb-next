'use client'
import { ledgerMovementKinds } from './LedgerMovementKinds'
import CardPayment from './CardPayment'
import { PaymentFields } from './PaymentFields'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { ledgerMovementCapabilities } from '@/capabilities/ledger/movements/capabilities'
import type { PaymentMethods } from './usePaymentMethods'

type DepositProps = {
    methods: PaymentMethods,
    customerSessionClientSecret: string | undefined,
}

export const CreateDepositSubmitter = Submitter.fromCapability({
    capability: ledgerMovementCapabilities.createDeposit,
    kinds: ledgerMovementKinds,
}, ({ Field, Show, Values, Step }) => ({
    methods,
    customerSessionClientSecret,
}: DepositProps) => <>
    <Field kind="amount" name="funds" label={texts.amount} step={1} required />
    <PaymentFields members={{ Field, Show }} methods={methods} card={<Values of={['funds']}>
        {([funds]) => <CardPayment
            Step={Step}
            paymentOf={deposit => deposit.payment}
            amount={funds}
            customerSessionClientSecret={customerSessionClientSecret}
        />}
    </Values>} />
</>)

export const CreatePayoutSubmitter = Submitter.fromCapability({
    capability: ledgerMovementCapabilities.createPayout,
    kinds: ledgerMovementKinds,
}, ({ Field }) => <>
    <Field kind="amount" name="funds" label={texts.amount} step={1} min={0} required />
    <Field kind="amount" name="fees" label={texts.fees} step={1} min={0} required />
    <Field kind="optionalText" name="description" label={texts.comment} />
</>)
