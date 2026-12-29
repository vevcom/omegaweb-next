'use client'
import { useResolvedPath } from './rowContext'
import { SubmitterContext } from './submitterContext'
import { TabContext } from './tabContext'
import { hiddenKind } from './Kinds/HiddenKind'
import { usePickText } from '#pickText'
import { FormInputSlot } from '@/components/Form/FormContext'
import { useCallback, useContext, useEffect, useLayoutEffect, useSyncExternalStore } from 'react'
import type { FormStore } from './formStore'
import type { KindSpec, Kinds, LabelOf, SpecFor } from './Kinds/kind'
import type { PathsOf, ValueAt } from './pathTypes'
import type { LanguageText } from '@/lib/languages'
import type { Context, ReactNode } from 'react'

/**
 * The field of one submitter. It reads the store from the context of the submitter it was made
 * with, so it writes to that form and to no other, and renders the component of the kind it is
 * given, made anew when its form starts over if the kind is uncontrolled, and hands it its label, or
 * the one the kind carries when it gives none. Inside a row of a list its name is resolved to that
 * row. It shows its first error, and without one the first finding of the form's soft check at it,
 * below it in the room it keeps, or laid over what is below it with `errorRoom={false}`, and tells
 * the tab it is on of both.
 * The table of kinds is a parameter so that the compiler follows that a kind's component and its
 * props belong together.
 */
export function makeField<Specs extends Record<string, KindSpec>>(
    OwnStoreContext: Context<FormStore | null>,
    kinds: Kinds<Specs>,
) {
    return function Field<KindName extends keyof Specs>({ errorRoom, ...props }: AnyFieldProps<Specs, KindName>) {
        const store = useOwnStore(OwnStoreContext, `The field "${props.name}"`)
        const path = useResolvedPath(props.name)
        const kind = kinds[props.kind]
        const label = usePickText()(props.label ?? kind.label)
        if (label === undefined) throw new Error(`The field "${props.name}" has no label, and its kind carries none.`)
        const generation = useGeneration(store)
        const { errors, softIssues, ...stored } = useStoredValue(store, path, kind.emptyValue, generation)
        const report = useContext(TabContext)
        const refused = errors.length > 0
        const soft = store.softChecks(path) ? softIssues : undefined
        useEffect(() => {
            report?.(path, { refused, soft })
            return () => report?.(path, { refused: false })
        }, [report, path, refused, soft])

        return <FormInputSlot
            input={<kind.Component
                key={kind.uncontrolled ? generation : undefined}
                {...props}
                label={label}
                field={{ ...stored, name: path }}
            />}
            errors={errors}
            softIssue={softIssues.at(0)}
            reserveLine={kind !== hiddenKind}
            errorRoom={errorRoom}
            pending={false}
        />
    }
}

/**
 * The field of a schema: `kind` is a key of the table of kinds, `name` is a name that fits that
 * kind, `label` is left out only for a kind that carries one, and the other props are that kind's,
 * for what the schema takes under the name. They are also what the implementation takes, so the one
 * implementation is the field of every schema.
 */
export type FieldOf<Input, Specs extends Record<string, KindSpec>> = <
    KindName extends keyof Specs,
    Name extends NamesFor<Input, Specs[KindName]>,
>(props: {
    kind: KindName,
    name: Name,
    errorRoom?: boolean,
} & LabelOf<Specs[KindName]> & SpecFor<Specs[KindName], ValueAt<Input, Name>>['props']) => ReactNode

/**
 * The names that fit a kind: those where the kind writes something and the schema takes what it
 * writes. A name inside a list is its path with no index.
 */
type NamesFor<Input, Spec extends KindSpec> = {
    [Path in PathsOf<Input>]: Fits<SpecFor<Spec, ValueAt<Input, Path>>['writes'], ValueAt<Input, Path>> extends true
        ? Path
        : never
}[PathsOf<Input>]

type Fits<Writes, Value> = [Writes] extends [never] ? false : [Writes] extends [Value] ? true : false

type AnyFieldProps<Specs extends Record<string, KindSpec>, KindName extends keyof Specs> =
    { kind: KindName, name: string, label?: LanguageText, errorRoom?: boolean } & Specs[KindName]['props']

/** The store of the submitter that `OwnStoreContext` was made for, and an error that says why when it is not around. */
export function useOwnStore(OwnStoreContext: Context<FormStore | null>, what: string) {
    const store = useContext(OwnStoreContext)
    const insideSubmitter = useContext(SubmitterContext) !== null
    if (store) return store
    throw new Error(insideSubmitter
        ? `${what} is inside another submitter than the one it was made with. `
            + 'It belongs to that submitter alone: use what was exported beside this submitter.'
        : `${what} is not inside the submitter it was made with. `
            + 'A pop-up renders what is in it outside whatever is around it, '
            + 'so a form in a pop-up has its submitter inside the pop-up too.')
}

/** The value the store holds at a path, as it changes. */
export function useStoreValue(store: FormStore, path: string) {
    const subscribe = useCallback((listener: () => void) => store.subscribeToField(path, listener), [store, path])
    return useSyncExternalStore(subscribe, () => store.value(path), () => store.value(path))
}

/**
 * The times the form has started over. A field and a list mount again at each, in place, so the form
 * holds their empty value again where what it started over to holds nothing.
 */
export function useGeneration(store: FormStore) {
    return useSyncExternalStore(store.subscribeToForm, store.generation, store.generation)
}

function useStoredValue(store: FormStore, path: string, emptyValue: unknown, generation: number) {
    // In the commit, before the browser hands the page another event, so a press right after it sends this field.
    useLayoutEffect(() => store.mount(path, emptyValue), [store, path, emptyValue, generation])

    const subscribe = useCallback((listener: () => void) => store.subscribeToField(path, listener), [store, path])
    const value = useStoreValue(store, path)
    const errors = useSyncExternalStore(subscribe, () => store.errors(path), () => store.errors(path))
    const softIssues = useSyncExternalStore(subscribe, () => store.softIssues(path), () => store.softIssues(path))

    return {
        value,
        errors,
        softIssues,
        set: (next: unknown) => store.setValue(path, next),
        setReader: (read: () => unknown) => store.setReader(path, read),
        startFromReader: (read: () => unknown) => store.startFromReader(path, read),
        setShown: (shown: unknown) => store.setShown(path, shown),
        leave: () => store.leave(path),
    }
}
