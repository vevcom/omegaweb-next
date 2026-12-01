'use client'
import { defineKind } from './kind'

/**
 * A value the form sends as it was given and shows nowhere, such as when what is edited was last
 * saved. It fits any name.
 */
export const hiddenKind = defineKind.controlled<HiddenSpec>(undefined, () => null)

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- `this` is only typed in an interface.
interface HiddenSpec {
    value: unknown,
    writes: this['value'],
    props: Record<never, never>,
}
