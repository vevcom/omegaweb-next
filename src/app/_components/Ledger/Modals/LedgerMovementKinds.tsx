'use client'
import { Form } from '@/components/Form/Declared/Form'
import NumberInput from '@/components/UI/NumberInput'
import TextInput from '@/components/UI/TextInput'
import { convertAmount } from '@/lib/currency/convert'

/**
 * The kinds of the forms of a ledger movement beside every kind a form has: an amount typed in
 * kroner and written in øre, and a text left out when it is empty.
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
}
