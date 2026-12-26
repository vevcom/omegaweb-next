'use client'
import { defineKind } from './kind'
import DateInput from '@/components/UI/DateInput'
import { dateOfInputValue } from '@/lib/dates/dateInputValue'

// A required date that is emptied is written as a date that is no instant, which `z.date()` refuses, since a
// schema that may leave the date out takes no date as no change.
export const dateKind = defineKind.uncontrolled<{ writes: Date, props: { includeTime?: boolean, required?: boolean } }>(
    undefined,
    ({ label, field, includeTime, required }) => (
        <DateInput
            label={label}
            includeTime={includeTime}
            required={required}
            defaultValue={startsAt(field.initialValue)}
            onChange={event => field.set(dateOfInputValue(event.target.value) ?? (required ? new Date(NaN) : undefined))}
            onBlur={field.leave}
        />
    ),
)

/** The date an input starts from, which is none for what is no instant. */
export function startsAt(value: unknown) {
    return value instanceof Date && !Number.isNaN(value.getTime()) ? value : undefined
}
