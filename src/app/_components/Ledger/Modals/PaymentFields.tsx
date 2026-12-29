'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import Checkbox from '@/components/UI/Checkbox'
import { displayAmount } from '@/lib/currency/convert'
import type { LanguageText } from '@/lib/languages'
import type { PaymentMethods } from './usePaymentMethods'
import type { PaymentProvider } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

/**
 * How a payment is made, and what each way to pay asks for. `card` is the form's own `CardPayment`, since its `Step`
 * is typed by what the form's action gives. No way is asked for when the balance covers the price.
 */
export function PaymentFields({ members: { Field, Show }, methods, covered = false, card }: {
    members: PaymentMembers,
    methods: PaymentMethods,
    covered?: boolean,
    card: ReactNode,
}) {
    const { paymentMethods, chooses, allowed } = methods
    return <>
        {!covered && (chooses
            ? <Field kind="provider" name="provider" label={texts.payWith} providers={paymentMethods} />
            : <Field kind="hidden" name="provider" label={texts.payWith} />)}
        <Show field="provider" is="STRIPE">{card}</Show>
        <Show field="provider" is="MANUAL">
            {chooses && <Form.Text>
                <Checkbox name="iUseThisWithCare" required>{texts.usedWithCare}</Checkbox>
            </Form.Text>}
            <Field kind="amount" name="manualFees" label={texts.fees} step={1} min={0} required />
            {allowed.payManually.authorized && <Field kind="optionalText" name="description" label={texts.comment} />}
        </Show>
    </>
}

/** The price, and what of it the balance pays. */
export function PaymentTotals({ price, amountFromBalance }: { price: number, amountFromBalance: number }) {
    const pickText = usePickText()

    return <>
        <Form.Text className="flex justify-between font-bold">
            <span>{pickText(texts.total)}</span>
            <span>{displayAmount(price, false)}</span>
        </Form.Text>
        {amountFromBalance > 0 && <Form.Text className="flex justify-between text-base-content/80">
            <span>{pickText(texts.fromBalance)}</span>
            <span>-{displayAmount(amountFromBalance, false)}</span>
        </Form.Text>}
    </>
}

// Written out by use, since the `Field` of any form fits one typed by another's, also without these names or kinds.
type PaymentMembers = {
    Field: & ((props: ProviderProps) => ReactNode)
        & ((props: { kind: 'hidden', name: 'provider', label: LanguageText }) => ReactNode)
        & ((props: AmountProps) => ReactNode)
        & ((props: { kind: 'optionalText', name: 'description', label: LanguageText }) => ReactNode),
    Show: (props: { field: 'provider', is: PaymentProvider, children: ReactNode }) => ReactNode,
}

type ProviderProps = { kind: 'provider', name: 'provider', label: LanguageText, providers: PaymentProvider[] }

type AmountProps = { kind: 'amount', name: 'manualFees', label: LanguageText, step: number, min: number, required: boolean }
