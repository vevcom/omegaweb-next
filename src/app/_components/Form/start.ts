import { hasParentOf, readPath, samePathValue, withEntry, without, withPath } from './paths'
import type { FormValues } from './formStore'
import type { Held } from './held'
import type { ByPath } from './paths'

/** What a form is measured against. */
export type Start = {
    /** The defaults last given, by which new ones are known. */
    lastGiven: FormValues,
    /** What the form started from or last saved, which unsaved is measured against and discard puts back. */
    from: FormValues,
    /** The same to the soft check: what the last save left, not what it sent. */
    softFrom: FormValues,
    /** What a field shows without having been given it, with what the form started from there then. */
    shown: ByPath<{ from: unknown, value: unknown }>,
    /** What a form that saves itself last saved, since that never moves `from`. Defaults given since are newer. */
    savedItself?: FormValues,
}

export function startOf(given: FormValues): Start {
    return { lastGiven: given, from: given, softFrom: given, shown: new Map() }
}

export function startedFrom({ lastGiven }: Start, from: FormValues, softFrom: FormValues): Start {
    return { lastGiven, from, softFrom, shown: new Map() }
}

/** The start once other defaults are given. What a field shows goes where they hold another value there. */
export function movedTo({ shown }: Start, given: FormValues): Start {
    return {
        ...startOf(given),
        shown: without(shown, path => !samePathValue(readPath(given, path), shown.get(path)?.from)),
    }
}

/** The start with the empty value of a field where it holds none and holds the object around it. */
export function withEmptyValue(start: Start, path: string, emptyValue: unknown): Start {
    const filled = (values: FormValues) => (
        hasParentOf(values, path) && readPath(values, path) === undefined ? withPath(values, path, emptyValue) : values
    )
    return { ...start, from: filled(start.from), softFrom: filled(start.softFrom) }
}

export function withShown(start: Start, path: string, value: unknown): Start {
    return { ...start, shown: withEntry(start.shown, path, { from: readPath(start.from, path), value }) }
}

export function isUnsaved(held: Held, start: Start) {
    return held.unsavedReaders.size > 0 || !samePathValue(held.values, fromAsShown(held, start))
}

/** What the form started from, with what a field shows there while it still holds it, so it holds no change there. */
function fromAsShown({ values }: Held, { from, shown }: Start) {
    return Array.from(shown).reduce((started, [path, { value }]) => (
        hasParentOf(started, path) && samePathValue(readPath(values, path), value)
            ? withPath(started, path, value)
            : started
    ), from)
}
