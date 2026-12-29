'use client'
import { defineKind } from './kind'
import Checkbox from '@/components/UI/Checkbox'
import type { LanguageNode } from '@/lib/languages'

type Choosable = string | number

const NONE: Choosable[] = []

/**
 * Boxes to tick, one for each option, writing the values of those ticked. An option that is
 * disabled cannot be ticked or unticked, so it keeps what the form started with.
 */
export const choicesKind = defineKind.controlled<ChoicesSpec>(NONE, ({ field, options }) => {
    const held: unknown[] = Array.isArray(field.value) ? field.value : NONE
    const chosen = held.filter(isChoosable)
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

/**
 * Choices fit a name whose value is a list of words or of numbers, and their options are values the list takes. A list of
 * anything else fits no choices.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- `this` is only typed in an interface.
interface ChoicesSpec {
    value: Choosable[],
    writes: ListOf<Exclude<this['value'][number], object>>,
    props: ChoicesProps<Exclude<this['value'][number], object>>,
}

type ListOf<Value> = [Value] extends [never] ? never : Value[]

type ChoicesProps<Value> = { options: { value: Value, label: LanguageNode, disabled?: boolean }[] }

function isChoosable(value: unknown): value is Choosable {
    return typeof value === 'string' || typeof value === 'number'
}
