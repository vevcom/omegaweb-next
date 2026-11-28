'use client'
import { useOwnStore } from './Field'
import { useCallback, useSyncExternalStore } from 'react'
import type { FormStore } from './formStore'
import type { Context, ReactNode } from 'react'

/**
 * What is shown while a field of one submitter holds a value. It reads the store of the submitter
 * it was made with, as that submitter's field does. What it hides is taken away, so a field in it
 * is not sent while it is hidden, and keeps what was typed in it until it is shown again.
 */
export function makeShow(OwnStoreContext: Context<FormStore | null>) {
    return function Show({ field, is, children }: { field: string, is: unknown, children?: ReactNode }) {
        const store = useOwnStore(OwnStoreContext, `The part shown by the field "${field}"`)
        const subscribe = useCallback((listener: () => void) => store.subscribeToField(field, listener), [store, field])
        const value = useSyncExternalStore(subscribe, () => store.value(field), () => store.value(field))

        return Object.is(value, is) ? children : null
    }
}

/**
 * What is shown by a field of a schema: `field` is a key of the schema's input, and `is` a value it
 * takes there that is no object, since it is compared with what the field holds.
 */
export type ShowOf<Input> = <Name extends keyof Input & string>(props: {
    field: Name,
    is: Exclude<Input[Name], object | undefined>,
    children: ReactNode,
}) => ReactNode
