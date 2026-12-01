import type { ComponentType } from 'react'

/**
 * A kind of field: the value an empty one holds, and the component that binds an input of
 * `_components/UI/` to the form. `Spec['writes']` is what it sets in the form, so it fits a name where
 * the schema takes that. The empty value of a text field is `''`. A number field has no number that
 * means empty, so its empty value is `undefined`. `Spec['props']` is what it takes beside `kind`,
 * `name` and `label`. A controlled kind shows the value its form holds on every render, so it follows
 * a start-over by itself. An `uncontrolled` one took its value when it mounted and holds a copy of its
 * own, so its component is made anew when its own form starts over, the nearest, and not when a form
 * around that one does. Nothing else under the form is made anew then but the rows of a list, which a
 * form cannot tell from the rows it started over to.
 */
export function defineKind<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: ComponentType<{ label: string, field: FieldBinding<Spec['writes']> } & Spec['props']>,
    { uncontrolled = false }: { uncontrolled?: boolean } = {},
): Kind<Spec> {
    return { emptyValue, Component, uncontrolled }
}

/**
 * What the component of a kind binds its input with: its one value, and nothing else of the form.
 * The form holds its values by name and cannot say what the value is, so the component narrows it.
 * A kind whose empty value is `undefined` sets that when its input is emptied. `setReader` sets a
 * value that is costly to make, which the form then makes only when it reads it, and
 * `startFromReader` sets such a value as what the field starts from, which marks nothing unsaved.
 * `setShown` sets what the input shows without having been given it, which is no change while the
 * form holds nothing there or no change it has not saved, and a change otherwise.
 */
export type FieldBinding<Writes> = {
    name: string,
    value: unknown,
    set: (value: Writes | undefined) => void,
    setReader: (read: () => Writes) => void,
    startFromReader: (read: () => Writes) => void,
    setShown: (value: Writes) => void,
    leave: () => void,
}

/**
 * What a kind writes and takes. A kind whose writes and props depend on the name, such as a select
 * whose options are values the schema takes there, declares `value`, the values it can hold, and
 * reads `this['value']` in an interface. A field narrows it to what the schema takes under its name.
 */
export type KindSpec = { value?: unknown, writes: unknown, props: object }

/** The spec of a kind for a name whose schema takes `Value`. */
export type SpecFor<Spec extends KindSpec, Value> = Spec & { value: Value }

type Kind<Spec extends KindSpec> = {
    emptyValue: unknown,
    Component: ComponentType<{ label: string, field: FieldBinding<Spec['writes']> } & Spec['props']>,
    uncontrolled: boolean,
    /** In the types alone and never set, so that a table of kinds says what each of them writes and takes. */
    spec?: Spec,
}

export type Kinds<Specs extends Record<string, KindSpec>> = { [Name in keyof Specs]: Kind<Specs[Name]> }

export type SpecsOf<Table> = { [Name in keyof Table]: Table[Name] extends Kind<infer Spec> ? Spec : never }
