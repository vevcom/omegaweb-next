'use client'
import { useState } from 'react'
import type { ComponentType, FunctionComponent } from 'react'

// Only the definers set it, so a kind cannot be written as an object by hand.
const madeByADefiner = Symbol('a kind made by a definer')

/**
 * A kind of field: the value an empty one holds, and the component that binds an input of
 * `_components/UI/` to the form. `Spec['writes']` is what it sets in the form, so it fits a name where
 * the schema takes that. The empty value of a text field is `''`. A number field has no number that
 * means empty, so its empty value is `undefined`, and it writes `null` when it is emptied, which a
 * schema tells from a number left out. `Spec['props']` is what it takes beside `kind`, `name` and
 * `label`. A kind is controlled or uncontrolled, and says which by the one it is made with,
 * whose component is handed what that pattern binds with and nothing else of the field. Nothing else
 * under a form is made anew when it starts over but the rows of a list, which a form cannot tell from
 * the rows it started over to. A kind given `{ label }` carries it, so its field may leave `label` out,
 * and one it is given wins.
 */
export const defineKind = { controlled, uncontrolled }

/**
 * A kind whose input shows the value its form holds on every render, `field.value`, so it follows
 * a start-over by itself and is never made anew by the form.
 */
function controlled<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: ControlledComponent<Spec>,
): Kind<Spec>
function controlled<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: ControlledComponent<Spec>,
    carried: CarriedLabel,
): Kind<Spec & CarriesLabel>
function controlled<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: ControlledComponent<Spec>,
    carried?: CarriedLabel,
): Kind<Spec> {
    return {
        emptyValue,
        Component: function Controlled(props) {
            const { name, value, set, setShown, leave } = props.field
            return Component({ ...props, field: { name, value, set, setShown, leave } })
        },
        uncontrolled: false,
        label: carried?.label,
        [madeByADefiner]: true,
    }
}

/**
 * A kind whose input holds a copy of its own, which it starts from `field.initialValue`, what the
 * form held when the component was made. It is given no live value, and is made anew when its own
 * form starts over, the nearest, and not when a form around that one does.
 */
function uncontrolled<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: UncontrolledComponent<Spec>,
): Kind<Spec>
function uncontrolled<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: UncontrolledComponent<Spec>,
    carried: CarriedLabel,
): Kind<Spec & CarriesLabel>
function uncontrolled<Spec extends KindSpec>(
    emptyValue: Spec['writes'] | undefined,
    Component: UncontrolledComponent<Spec>,
    carried?: CarriedLabel,
): Kind<Spec> {
    return {
        emptyValue,
        Component: function Uncontrolled(props) {
            const { name, value, set, setReader, startFromReader, leave } = props.field
            const [initialValue] = useState(value)
            return Component({ ...props, field: { name, initialValue, set, setReader, startFromReader, leave } })
        },
        uncontrolled: true,
        label: carried?.label,
        [madeByADefiner]: true,
    }
}

/** What the component of a controlled kind is given. */
export type ControlledProps<Spec extends KindSpec> =
    { label: string, field: ControlledBinding<Spec['writes']> } & Spec['props']

/** What the component of an uncontrolled kind is given. */
export type UncontrolledProps<Spec extends KindSpec> =
    { label: string, field: UncontrolledBinding<Spec['writes']> } & Spec['props']

type ControlledComponent<Spec extends KindSpec> = FunctionComponent<ControlledProps<Spec>>

type UncontrolledComponent<Spec extends KindSpec> = FunctionComponent<UncontrolledProps<Spec>>

type CarriedLabel = { label: string }

declare const carriesLabel: unique symbol

/** In the spec of a kind given a label. Only the definers can write it, so no spec claims one it was not given. */
type CarriesLabel = { [carriesLabel]: true }

/**
 * The label a field takes: one it may leave out only when its kind carries one, also where `kind` is a
 * union, which leaves it out only when every kind of the union carries one.
 */
export type LabelOf<Spec extends KindSpec> = [Spec] extends [CarriesLabel] ? { label?: string } : { label: string }

/**
 * What the component of a controlled kind binds its input with: its one value, and nothing else of
 * the form. The form holds its values by name and cannot say what the value is, so the component
 * narrows it. A kind whose empty value is `undefined` sets that when its input is emptied, but the
 * number kind, which sets `null`.
 * `setShown` sets what the input shows without having been given it, which is no change while the
 * form holds nothing there or no change it has not saved, and a change otherwise.
 */
export type ControlledBinding<Writes> = Pick<FieldBinding<Writes>, 'name' | 'value' | 'set' | 'setShown' | 'leave'>

/**
 * What the component of an uncontrolled kind binds its input with: `initialValue` in place of a live
 * value, `setReader`, which sets a value that is costly to make as the function that makes it, so the
 * form makes it only when it reads it, and `startFromReader`, which sets such a value as what the
 * field starts from and marks nothing unsaved. A reader is read whenever the form reads the value,
 * which a controlled kind does on every render.
 */
export type UncontrolledBinding<Writes> =
    Pick<FieldBinding<Writes>, 'name' | 'set' | 'setReader' | 'startFromReader' | 'leave'> & { initialValue: unknown }

/** What the field hands the component of every kind. */
type FieldBinding<Writes> = {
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
    /** The label the kind carries, which its field is given when it gives none. */
    label: string | undefined,
    [madeByADefiner]: true,
    /** In the types alone and never set, so that a table of kinds says what each of them writes and takes. */
    spec?: Spec,
}

export type Kinds<Specs extends Record<string, KindSpec>> = { [Name in keyof Specs]: Kind<Specs[Name]> }

export type SpecsOf<Table> = { [Name in keyof Table]: Table[Name] extends Kind<infer Spec> ? Spec : never }
