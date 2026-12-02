'use client'
import { defineKind } from './kind'
import NumberInput from '@/components/UI/NumberInput'

// An emptied number is written as none, which an update takes to clear the number or refuses, where a number
// left out is no change.
export const numberKind = defineKind.controlled<{
    writes: number | null,
    props: { className?: string, min?: number, step?: number, required?: boolean },
}>(
    undefined,
    ({ label, field, className, min, step, required }) => (
        <NumberInput
            name={field.name}
            label={label}
            className={className}
            min={min}
            step={step}
            required={required}
            value={typeof field.value === 'number' ? field.value : ''}
            onChange={event => field.set(Number.isNaN(event.target.valueAsNumber) ? null : event.target.valueAsNumber)}
            onBlur={field.leave}
        />
    ),
)
