'use client'
import { defineKind } from './kind'
import { SelectString } from '@/components/UI/Select'
import { useLayoutEffect } from 'react'
import type { ControlledBinding } from './kind'
import type { LanguageText } from '@/lib/languages'

type Selectable = string | number | null

export const selectKind = defineKind.controlled<SelectSpec>(undefined, SelectInput)

/** A select fits a name whose values are words, numbers or none, and its options are values the schema takes there. */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- `this` is only typed in an interface.
interface SelectSpec {
    value: Selectable,
    writes: Exclude<this['value'], object>,
    props: SelectProps<Exclude<this['value'], object>>,
}

type SelectProps<Value> = { options: { value: Value, label: LanguageText }[] }

type SelectInputProps<Value> = { label: string, field: ControlledBinding<Value> } & SelectProps<Value>

/**
 * An option's value may be a number or none, which an option of the DOM cannot hold, so the input is
 * given positions. A browser shows the first option when no option has the value, so that is written.
 */
export function SelectInput<Value extends Selectable>({ label, field, options }: SelectInputProps<Value>) {
    const position = options.findIndex(option => option.value === field.value)
    const first = options.at(0)
    useLayoutEffect(() => {
        if (position < 0 && first) field.setShown(first.value)
    }, [field, position, first])

    return (
        <SelectString
            label={label}
            value={String(position)}
            options={options.map((option, index) => ({ value: String(index), label: option.label }))}
            onChange={picked => field.set(options[Number(picked)].value)}
            onBlur={field.leave}
        />
    )
}
