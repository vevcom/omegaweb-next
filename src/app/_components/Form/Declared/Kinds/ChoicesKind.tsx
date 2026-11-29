'use client'
import { defineKind } from './kind'
import Checkbox from '@/components/UI/Checkbox'
import type { ReactNode } from 'react'

const NONE: number[] = []

/**
 * Boxes to tick, one for each option, writing the values of those ticked. An option that is
 * disabled cannot be ticked or unticked, so it keeps what the form started with.
 */
export const choicesKind = defineKind<{
    writes: number[],
    props: { options: { value: number, label: ReactNode, disabled?: boolean }[] },
}>(NONE, ({ field, options }) => {
    const held: unknown[] = Array.isArray(field.value) ? field.value : NONE
    const chosen = held.filter(value => typeof value === 'number')
    return <ul className="
        m-0 p-0 flex flex-row flex-wrap gap-x-6 list-none
        [&_li]:flex [&_li]:items-center [&_li]:z-1
        [&_li:hover]:z-2
    ">
        {options.map(option => <li key={option.value}>
            <Checkbox
                disabled={option.disabled}
                checked={chosen.includes(option.value)}
                onChange={event => field.set(event.target.checked
                    ? [...chosen, option.value]
                    : chosen.filter(value => value !== option.value))}
                onBlur={field.leave}
            >
                {option.label}
            </Checkbox>
        </li>)}
    </ul>
})
