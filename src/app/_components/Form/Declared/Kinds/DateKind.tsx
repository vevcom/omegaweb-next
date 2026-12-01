'use client'
import { defineKind } from './kind'
import DateInput from '@/components/UI/DateInput'
import { dateOfInputValue } from '@/lib/dates/dateInputValue'

// The input keeps what is typed in it, and is given the form's date only when it is first rendered. A required
// date that is emptied is written as a date that is no instant, which `z.date()` refuses, since a schema that
// may leave the date out takes no date as no change.
export const dateKind = defineKind<{ writes: Date, props: { includeTime?: boolean, required?: boolean } }>(
    undefined,
    ({ label, field, includeTime, required }) => (
        <DateInput
            label={label}
            includeTime={includeTime}
            required={required}
            defaultValue={field.value instanceof Date && !Number.isNaN(field.value.getTime()) ? field.value : undefined}
            onChange={event => field.set(dateOfInputValue(event.target.value) ?? (required ? new Date(NaN) : undefined))}
            onBlur={field.leave}
        />
    ),
    { uncontrolled: true },
)
