'use client'
import { defineKind } from './kind'
import NumberInput from '@/components/UI/NumberInput'

export const numberKind = defineKind.controlled<{
    writes: number,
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
            onChange={event => field.set(Number.isNaN(event.target.valueAsNumber) ? undefined : event.target.valueAsNumber)}
            onBlur={field.leave}
        />
    ),
)
