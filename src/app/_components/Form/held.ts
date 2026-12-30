import {
    isAtOrBelow, isBelow, listAt, movedWithRows, readPath, samePathValue, withEntry, without, withPath,
} from './paths'
import type { FormValues } from './formStore'
import type { ByPath } from './paths'
import type { ErrorMessage } from '@/services/error'

/** Makes a value that is costly to make, when it is read. */
export type Reader = () => unknown

/** What a form holds: its values, and all that belongs to the value at a path and follows it. */
export type Held = {
    values: FormValues,
    readers: ByPath<Reader>,
    /** The readers set by a change, each by the id it got then, until one is found to read what is saved. */
    unsavedReaders: ByPath<number>,
    rowKeys: ByPath<number[]>,
    changed: ByPath<true>,
    errors: ByPath<ErrorMessage[]>,
    nextRowKey: number,
    nextReaderId: number,
}

/** What a submit takes along. A reader whose id is not below `nextReaderId` was set after it. */
export type Taken = Pick<Held, 'values' | 'nextReaderId'>

export function heldAtStart(values: FormValues): Held {
    return {
        values,
        readers: new Map(),
        unsavedReaders: new Map(),
        rowKeys: new Map(),
        changed: new Map(),
        errors: new Map(),
        nextRowKey: 0,
        nextReaderId: 0,
    }
}

/** Holds `values` in place of all it held. The rows get new keys, and a field changed before still counts as changed. */
export function startedAnew(held: Held, values: FormValues): Held {
    return {
        values,
        readers: new Map(),
        unsavedReaders: new Map(),
        rowKeys: new Map(),
        changed: held.changed,
        errors: new Map(),
        nextRowKey: held.nextRowKey,
        nextReaderId: held.nextReaderId,
    }
}

/** A value written over a list, or over what holds one, gives that list new keys, and its rows lose their errors. */
export function written(held: Held, path: string, value: unknown): Held {
    return {
        values: withPath(held.values, path, value),
        readers: without(held.readers, at => isAtOrBelow(at, path)),
        unsavedReaders: without(held.unsavedReaders, at => isAtOrBelow(at, path)),
        rowKeys: without(held.rowKeys, at => isAtOrBelow(at, path)),
        changed: held.changed,
        errors: without(held.errors, at => isBelow(at, path)),
        nextRowKey: held.nextRowKey,
        nextReaderId: held.nextReaderId,
    }
}

/** Puts the rows of a list in the order of `order`, their old places, and drops those it leaves out. */
export function reordered(held: Held, listPath: string, order: number[]): Held {
    const { rowKeys, nextRowKey } = withRowKeys(held, listPath)
    const rows = listAt(held.values, listPath)
    const keys = rowKeys.get(listPath) ?? []
    const keysInOrder = withEntry(rowKeys, listPath, order.map(position => keys[position]))
    return {
        values: withPath(held.values, listPath, order.map(position => rows[position])),
        readers: movedWithRows(held.readers, listPath, order),
        unsavedReaders: movedWithRows(held.unsavedReaders, listPath, order),
        rowKeys: movedWithRows(keysInOrder, listPath, order),
        changed: movedWithRows(held.changed, listPath, order),
        errors: movedWithRows(held.errors, listPath, order),
        nextRowKey,
        nextReaderId: held.nextReaderId,
    }
}

export function withRow(held: Held, listPath: string, row: unknown): Held {
    const keyed = withRowKeys(held, listPath)
    return {
        ...keyed,
        values: withPath(held.values, listPath, [...listAt(held.values, listPath), row]),
        rowKeys: withEntry(keyed.rowKeys, listPath, [...rowKeysAt(keyed, listPath), keyed.nextRowKey]),
        nextRowKey: keyed.nextRowKey + 1,
    }
}

/** Gives each row of a list a key, by which it is told apart when one above it is taken out, unless its rows have theirs. */
export function withRowKeys(held: Held, listPath: string): Held {
    const { length } = listAt(held.values, listPath)
    if (held.rowKeys.get(listPath)?.length === length) return held
    const keys = Array.from({ length }, (_, position) => held.nextRowKey + position)
    return { ...held, rowKeys: withEntry(held.rowKeys, listPath, keys), nextRowKey: held.nextRowKey + length }
}

export function rowKeysAt(held: Held, listPath: string) {
    return withRowKeys(held, listPath).rowKeys.get(listPath) ?? []
}

export function readHeld({ values, readers }: Held, path: string) {
    const reader = readers.get(path)
    return reader ? reader() : readPath(values, path)
}

/** The values, with what each of `readers` makes in its place. */
export function valuesRead(values: FormValues, readers: ByPath<Reader>, make = (reader: Reader) => reader()) {
    return Array.from(readers).reduce((made, [path, reader]) => withPath(made, path, make(reader)), values)
}

export function withUnsavedReader(held: Held, path: string, reader: Reader): Held {
    return {
        ...withStartingReader(held, path, reader),
        unsavedReaders: withEntry(held.unsavedReaders, path, held.nextReaderId),
        nextReaderId: held.nextReaderId + 1,
    }
}

/** Sets a reader as what the field starts from, which is no change. What was unsaved there stays so. */
export function withStartingReader(held: Held, path: string, reader: Reader): Held {
    return { ...held, readers: withEntry(held.readers, path, reader) }
}

export function takenFrom(held: Held): Taken {
    return {
        values: unsavedPaths(held).reduce((made, path) => withPath(made, path, readHeld(held, path)), held.values),
        nextReaderId: held.nextReaderId,
    }
}

/** The readers a submit took along are saved, and hold what it took. */
export function settledTaken(held: Held, taken: Taken): Held {
    return Array.from(held.unsavedReaders)
        .filter(([, id]) => id < taken.nextReaderId)
        .reduce((settled, [path]) => settledAt(settled, path, readPath(taken.values, path)), held)
}

/** An unsaved reader that reads what `saved` holds at its path is saved. The same `held` is given when none does. */
export function settledHolding(held: Held, saved: FormValues): Held {
    return unsavedPaths(held)
        .map(path => ({ path, made: readHeld(held, path) }))
        .filter(({ path, made }) => samePathValue(made, readPath(saved, path)))
        .reduce((settled, { path, made }) => settledAt(settled, path, made), held)
}

function settledAt(held: Held, path: string, made: unknown): Held {
    return {
        ...held,
        values: withPath(held.values, path, made),
        unsavedReaders: without(held.unsavedReaders, at => at === path),
    }
}

function unsavedPaths({ unsavedReaders }: Held) {
    return Array.from(unsavedReaders.keys())
}
