'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import HorizontalSelector from '@/components/UI/HorizontalSelector'
import NumberInput from '@/components/UI/NumberInput'
import TextInput from '@/components/UI/TextInput'
import { convertAmount } from '@/lib/currency/convert'
import type { LanguageText } from '@/lib/languages'
import type { PaymentProvider } from '@/prisma-generated-pn-types'

const providerNames: Record<PaymentProvider, LanguageText> = {
    STRIPE: 'Stripe',
    MANUAL: texts.manualPayment,
}

/**
 * The kinds of the forms of a ledger movement beside every kind a form has: an amount typed in
 * kroner and written in øre, a text left out when it is empty, and the choice of how a movement is
 * paid among the providers it offers.
 */
export const ledgerMovementKinds = {
    ...Form.kinds,
    amount: Form.defineKind.controlled<{ writes: number, props: { min?: number, step?: number, required?: boolean } }>(
        undefined,
        ({ label, field, min, step, required }) => <NumberInput
            name={field.name}
            label={label}
            min={min}
            step={step}
            required={required}
            value={typeof field.value === 'number' ? field.value / 100 : ''}
            onChange={event => field.set(event.target.value === '' ? undefined : convertAmount(event.target.value))}
            onBlur={field.leave}
        />,
    ),
    optionalText: Form.defineKind.controlled<{ writes: string, props: object }>(
        undefined,
        ({ label, field }) => <TextInput
            name={field.name}
            label={label}
            value={typeof field.value === 'string' ? field.value : ''}
            onChange={event => field.set(event.target.value || undefined)}
            onBlur={field.leave}
        />,
    ),
    provider: Form.defineKind.controlled<{ writes: PaymentProvider, props: { providers: PaymentProvider[] } }>(
        undefined,
        ({ label, field, providers }) => <div className="flex flex-col">
            <span className="text-s mb-2 text-base-content/80">{label}</span>
            <HorizontalSelector<string>
                name={field.name}
                value={typeof field.value === 'string' ? field.value : ''}
                onChange={picked => field.set(providers.find(provider => provider === picked))}
                options={providers.map(provider => ({ value: provider, label: providerNames[provider] }))}
            />
        </div>,
    ),
}
