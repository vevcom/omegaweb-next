'use client'
import { defineKind } from './kind'
import Dropdown from '@/components/UI/Dropdown'
import { useLayoutEffect } from 'react'
import type { ControlledBinding } from './kind'
import type { LanguageText } from '@/lib/languages'

type Selectable = string | number | null

export const dropdownKind = defineKind.controlled<DropdownSpec>(undefined, DropdownInput)

/** A dropdown fits a name whose values are words, numbers or none, and its options are values the schema takes there. */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- `this` is only typed in an interface.
interface DropdownSpec {
    value: Selectable,
    writes: Exclude<this['value'], object>,
    props: DropdownProps<Exclude<this['value'], object>>,
}

type DropdownProps<Value> = {
    options: { value: Value, label: LanguageText, section?: LanguageText }[],
    searchable?: boolean,
}

type DropdownInputProps = { label: string, field: ControlledBinding<Selectable> } & DropdownProps<Selectable>

/**
 * Written as a select writes: an option's value may be none, so the dropdown is given positions, and the
 * first option is written while the form holds a value none of its options has. A pick leaves the field.
 */
function DropdownInput({ label, field, options, searchable }: DropdownInputProps) {
    const position = options.findIndex(option => option.value === field.value)
    const first = options.at(0)
    useLayoutEffect(() => {
        if (position < 0 && first) field.setShown(first.value)
    }, [field, position, first])

    return (
        <Dropdown
            label={label}
            searchable={searchable}
            value={position}
            options={options.map((option, index) => ({ value: index, label: option.label, section: option.section }))}
            onChange={picked => {
                field.set(options[picked].value)
                field.leave()
            }}
        />
    )
}
