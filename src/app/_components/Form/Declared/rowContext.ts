'use client'
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'

/**
 * The rows a part of a form is inside, from the outermost: for each, the name of its list as it was
 * written and the path of the row. A name inside a row is written with no index and resolved here.
 */
export const RowContext = createContext<Row | null>(null)

type Row = {
    rows: { list: string, path: string }[],
    index: number,
    count: number,
    remove: () => void,
    /** Where the row is dragged from, in a list that is reordered. */
    handle: ReactNode,
}

/**
 * The path a name stands for where it is written: `variants.quotas.places` in the second quota of
 * the first variant is `variants.0.quotas.1.places`. A name with a dot is one of the rows of the list
 * before its last dot, and outside such a row it stands for no value. The compiler cannot tell where
 * a name is written, so that is an error in development.
 */
export function useResolvedPath(name: string) {
    return resolvedPath(useContext(RowContext)?.rows ?? [], name)
}

/** The paths several names stand for where they are written, in their order. */
export function useResolvedPaths(names: readonly string[]) {
    const rows = useContext(RowContext)?.rows ?? []
    return names.map(name => resolvedPath(rows, name))
}

/** The row a part of a form is inside: its place, the number of rows, how to take it out and its handle. */
export function useRow() {
    const row = useContext(RowContext)
    if (!row) throw new Error('Form.useRow is not inside a row of a list.')
    const { index, count, remove, handle } = row
    return { index, count, remove, handle }
}

function resolvedPath(rows: Row['rows'], name: string) {
    const row = rows
        .filter(({ list }) => name.startsWith(`${list}.`))
        .sort((one, other) => other.list.length - one.list.length)[0]
    const list = name.slice(0, Math.max(name.lastIndexOf('.'), 0))
    if (process.env.NODE_ENV !== 'production' && list !== '' && row?.list !== list) {
        throw new Error(`The name "${name}" is a name in the rows of the list "${list}", and is not inside a row of it.`)
    }
    return row ? `${row.path}${name.slice(row.list.length)}` : name
}
