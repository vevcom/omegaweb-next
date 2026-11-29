'use client'
import { useOwnStore, useStoreValue } from './Field'
import { useResolvedPath } from './rowContext'
import { useSyncExternalStore } from 'react'
import type { FormStore } from './formStore'
import type { PathsOf, ValueAt } from './pathTypes'
import type { Context, ReactNode } from 'react'

/**
 * What is shown while a field of one submitter holds a value. It reads the store of the submitter
 * it was made with, as that submitter's field does, and inside a row the field of that row. What
 * it hides is taken away, so a field in it is not sent while it is hidden, unless it is in a row,
 * which is sent whole, and keeps what was typed in it until it is shown again.
 */
export function makeShow(OwnStoreContext: Context<FormStore | null>) {
    return function Show({ field, is, children }: { field: string, is: unknown, children?: ReactNode }) {
        const store = useOwnStore(OwnStoreContext, `The part shown by the field "${field}"`)
        const value = useStoreValue(store, useResolvedPath(field))

        return Object.is(value, is) ? children : null
    }
}

/**
 * What is shown by a field of a schema: `field` is a name of the schema's input, and `is` a value it
 * takes there that is no object, since it is compared with what the field holds.
 */
export type ShowOf<Input> = <Name extends PathsOf<Input>>(props: {
    field: Name,
    is: Exclude<ValueAt<Input, Name>, object | undefined>,
    children: ReactNode,
}) => ReactNode

/**
 * The value of a name of one submitter as it changes, for a client component under it that shows
 * more than a part shown or hidden. Inside a row the name is resolved to that row. With `saved` it
 * is the value as the form's last submit saved it, and what it started from before one, so a part
 * that acts on a save acts on what was sent and not on what was typed since. A form that saves
 * itself has no submit, and gives what it started from.
 */
export function makeUseValue(OwnStoreContext: Context<FormStore | null>) {
    return function useValue(name: string, { saved = false }: { saved?: boolean } = {}): unknown {
        const store = useOwnStore(OwnStoreContext, `The value of "${name}"`)
        const path = useResolvedPath(name)
        const current = useStoreValue(store, path)
        const readSaved = () => store.savedValue(path)
        const kept = useSyncExternalStore(store.subscribeToChanges, readSaved, readSaved)
        return saved ? kept : current
    }
}

export type UseValueOf<Input> = <Name extends PathsOf<Input>>(
    name: Name,
    options?: { saved?: boolean },
) => ValueAt<Input, Name> | undefined
