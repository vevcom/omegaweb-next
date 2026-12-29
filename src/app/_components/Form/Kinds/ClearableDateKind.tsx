'use client'
import { startsAt } from './DateKind'
import { defineKind } from './kind'
import DateInput from '@/components/UI/DateInput'
import { dateOfInputValue } from '@/lib/dates/dateInputValue'

/** A date that is written as none when it is emptied, since an update takes a date left out as no change. */
export const clearableDateKind = defineKind.uncontrolled<{ writes: Date | null, props: { includeTime?: boolean } }>(
    undefined,
    ({ label, field, includeTime }) => (
        <DateInput
            label={label}
            includeTime={includeTime}
            defaultValue={startsAt(field.initialValue)}
            onChange={event => field.set(dateOfInputValue(event.target.value) ?? null)}
            onBlur={field.leave}
        />
    ),
)
