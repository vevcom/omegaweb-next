'use client'
import { useOwnStore, useStoreValue } from './Field'
import { useResolvedPath, useResolvedPaths } from './rowContext'
import { useMemo, useSyncExternalStore } from 'react'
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
 * What a function of some values of one submitter renders, for a client component under it that
 * shows more than a part shown or hidden: `of` is the names, and the function is given their values
 * in that order. Inside a row each name is resolved to that row. It renders again when one of the
 * named values changes, and for a change of no other field. With `saved` the values are as the
 * form's last submit saved them, and what it started from before one, so a part that acts on a save
 * acts on what was sent and not on what was typed since. A form that saves itself has no submit,
 * and gives what it started from.
 */
export function makeValues(OwnStoreContext: Context<FormStore | null>) {
    return function Values({ of, saved = false, children }: AnyValuesProps) {
        const store = useOwnStore(OwnStoreContext, `The values of ${of.map(name => `"${name}"`).join(', ')}`)
        // The names are given anew each render, so the reading is kept by the paths they stand for.
        const paths = JSON.stringify(useResolvedPaths(of))
        const reading = useMemo(() => valuesReading(store, parsedPaths(paths), saved), [store, paths, saved])
        const values = useSyncExternalStore(reading.subscribe, reading.read, reading.read)
        return children(values)
    }
}

/**
 * The values of a schema by their names: `of` is names of the schema's input, and the function is
 * given the value at each, typed as the schema takes it there, in the order of the names.
 */
export type ValuesOf<Input> = <const Names extends readonly PathsOf<Input>[]>(props: {
    of: Names,
    saved?: boolean,
    children: (values: { [Index in keyof Names]: ValueAt<Input, Names[Index] & string> | undefined }) => ReactNode,
}) => ReactNode

/**
 * One subscription to the values at some paths, whose snapshot is the same array until one of
 * them changes, so a change elsewhere renders nothing again.
 */
export function valuesReading(store: FormStore, paths: readonly string[], saved: boolean) {
    let last: unknown[] | undefined
    const readOne = (path: string) => (saved ? store.savedValue(path) : store.value(path))

    return {
        subscribe: (listener: () => void) => {
            // A field that mounts with its empty value changes what the form started from, and notifies that field alone.
            const unsubscribes = paths.map(path => store.subscribeToField(path, listener))
            if (saved) unsubscribes.push(store.subscribeToChanges(listener))
            return () => unsubscribes.forEach(unsubscribe => unsubscribe())
        },
        read: () => {
            const next = paths.map(readOne)
            if (last?.length === next.length && next.every((value, index) => Object.is(value, last?.[index]))) return last
            last = next
            return next
        },
    }
}

function parsedPaths(paths: string) {
    const parsed: unknown = JSON.parse(paths)
    return Array.isArray(parsed) ? parsed.filter((path): path is string => typeof path === 'string') : []
}

type AnyValuesProps = {
    of: readonly string[],
    saved?: boolean,
    children: (values: unknown[]) => ReactNode,
}
