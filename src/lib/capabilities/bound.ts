import type { ActionReturn } from '@/services/actionTypes'
import type { ImplementedSubEntryOf, RetryGuarded, AnyEntryAuthorizer, ResultOf } from '@/services/serviceContract'
import type { z } from 'zod'

declare const boundWhat: unique symbol
declare const boundUnbound: unique symbol
declare const boundActions: unique symbol
declare const plainEntry: unique symbol

/**
 * A submitter, or an owner's client capabilities, with what is bound to it so far and the place in it that this value
 * stands for. It is plain data, so it crosses from a server component to a client one, and `of` and `form` are never
 * read where it is made, so either may be a reference to an export of a `'use client'` file. In the types it carries
 * what it is, `What`, what is still to bind before it is used, `Unbound`, and which of its entries have an action,
 * `Actions`. `ClientCapabilities` and `Submitter` make it, and `Form.Form`, its gates, `useAction` and `useAllowed` open it.
 */
export type Bound<What, Unbound, Actions = unknown> =
    & BoundData
    & Carrying<Invariant<What>, Invariant<Unbound>, Actions>

/** What a bound value holds at run time. */
export type BoundData = {
    readonly of: unknown,
    readonly form?: unknown,
    readonly at: readonly string[],
    readonly params?: unknown,
    readonly implementationParams?: unknown,
    readonly authorizerData?: unknown,
}

/**
 * What a bound value or a submitter says in the types alone: what it is, what is still to bind, and which of its
 * entries have an action. The last is held covariantly, so a value that says more of them is taken where less is
 * asked for.
 */
export type Carrying<WhatSaid, UnboundSaid, Actions = unknown> = {
    readonly [boundWhat]?: WhatSaid,
    readonly [boundUnbound]?: UnboundSaid,
    readonly [boundActions]?: () => Actions,
}

/** A function type that takes and gives the type, so what holds it is neither wider nor narrower. */
export type Invariant<Type> = (value: Type) => Type

/**
 * What a submitter is: the form's side, what `Form.Form` takes beside it, and the entry of a sub-contract it is the
 * form of, which for a form made from a plain capability is none.
 */
export type SubmitterWhat<Side, Implementation> = { readonly side: Side, readonly implementation: Implementation }

/**
 * What the client capability of a plain entry is: what a call of it takes and gives, since it implements no entry of a
 * sub-contract that would say so.
 */
export type PlainEntry<Params, Data, Result> = {
    readonly [plainEntry]: { readonly params: Params, readonly data: Data, readonly result: Result },
}

/** What a bound value is, as it carries it. */
export type WhatOfBound<X> = X extends BoundData & Carrying<Invariant<infer What>, unknown> ? What : never

/** What is still to bind of a bound value, as it carries it. */
export type UnboundOfBound<X> = X extends BoundData & Carrying<unknown, Invariant<infer Unbound>> ? Unbound : never

/**
 * The values bound to what is still to bind, each once: a key bound already, or that nothing takes, is given a sentence
 * in place of a value, and keys not known one by one are refused, since none of them could be told bound.
 */
export type ValuesToBind<Unbound, Key extends string> =
    & { readonly [Given in Key]: Given extends keyof Unbound ? Unbound[Given] : NotToBind<Given> }
    & (string extends Key ? 'Bound with keys known one by one' : unknown)

/** What is asked for in place of what has something still to bind: a sentence that names all of it, and the binder. */
export type StillToBind<Keys, Binder extends string> = `Still to bind with ${Binder}: ${Listed<Keys, BindingKeys>}`

export type Flat<Type> = { [Key in keyof Type]: Type[Key] }

/** What is still to bind of a capability or a form that takes these params. */
export type ParamsNeeded<Params> = [Params] extends [never] ? NothingUnbound : { params: Params }

/** Nothing still to bind. */
export type NothingUnbound = Record<never, never>

/** The params of the entry of a sub-contract that an owner's capability implements, never when it takes none. */
export type ImplementedParams<Implementation> = InputOf<ImplementedSubEntryOf<Implementation>['params']>

/** The data of the entry of a sub-contract that an owner's capability implements, never when it takes none. */
type ImplementedData<Implementation> = InputOf<ImplementedSubEntryOf<Implementation>['data']>

/** What the action of the entry of a sub-contract that an owner's capability implements gives. */
type ImplementedResult<Implementation> = ResultOf<ImplementedSubEntryOf<Implementation>>

/** The params of the entry a client capability is of, plain or implemented, never when it takes none. */
export type EntryParams<What> = What extends PlainEntry<infer Params, unknown, unknown> ? Params : ImplementedParams<What>

/** The data of the entry a client capability is of, plain or implemented, never when it takes none. */
export type EntryData<What> = What extends PlainEntry<unknown, infer Data, unknown> ? Data : ImplementedData<What>

/** What the action of the entry a client capability is of gives. */
export type EntryResult<What> =
    What extends PlainEntry<unknown, unknown, infer Result> ? Result : ImplementedResult<What>

/** The plain entry a client capability is of, or the sub-contract's entry it implements, and never for a group. */
export type EntryOf<What> = What extends PlainEntry<unknown, unknown, unknown> ? What : ImplementedSubEntryOf<What>

/** What is asked for in place of what is no entry's client capability, as a group and a plain capability are not. */
export type NoEntry = 'No entry\'s client capability, as ClientCapabilities.under(fooClientCapabilities, key) gives one'

/**
 * Refuses, with a sentence in its place, what is called as the client capability of an entry but is of none, as a
 * group, or whose `Actions` hold none: `defineCapabilities` gave it none, or the prop it came through does not name it
 * as called.
 */
export type CallableEntry<What, Actions> = [EntryOf<What>] extends [never]
    ? NoEntry
    : [Actions] extends [Acting] ? unknown
    : 'Never called: no action that gives what its entry says, or not named as called where it was handed over'

/**
 * Has an action: what `defineCapabilities` gives an owner's capability of an entry it was given an action for, and
 * what a bound value carries for such an entry wherever it is named as called.
 */
export type Acting = { readonly action: ActionGivenByDefineCapabilities }

/** Has an action that gives this, or more than this: what the entry a capability implements says its action gives. */
export type Giving<Result> = { readonly action: (...args: never[]) => Promise<ActionReturn<Result>> }

/**
 * Which of an owner's capabilities, or of what is bound of them, have an action, grouped as they are. One whose
 * action gives another shape than its entry says has none to call.
 */
export type ActionsOf<X> = X extends BoundData & Carrying<unknown, unknown, infer Actions>
    ? Actions
    : X extends { readonly authorizer: AnyEntryAuthorizer }
        ? X extends Acting & Giving<ResultSaid<X>> ? ActingOf<X> : NotActing
        : { readonly [Key in keyof X]: ActionsOf<X[Key]> }

/** The values bound, as the code that reads them sees them. */
export type OwnerValues = {
    readonly params?: unknown,
    readonly implementationParams?: unknown,
    readonly authorizerData?: unknown,
}

/** The place at the top of a service's capabilities, which `ClientCapabilities.from` gives. */
export function atTheTop(capabilities: object): BoundData {
    return { of: capabilities, at: [] }
}

/**
 * Binds values to a submitter or to client capabilities, or to one bound already. It reads nothing of what it binds,
 * so a server component may bind a reference to an export of a client file. Authorizer data bound below the top is
 * wrapped in the keys that lead there, so it is found by the same walk as the rest.
 */
export function bindValues(x: unknown, values: OwnerValues): BoundData {
    if (!isBound(x)) return { of: x, at: [], ...values }
    const { authorizerData, ...rest } = values
    return {
        ...dataOf(x),
        ...rest,
        ...(authorizerData === undefined ? {} : { authorizerData: rootedAt(x.at, authorizerData) }),
    }
}

/** The part under a key. It reads nothing of what it steps in, so a server component may call it. */
export function stepUnder(x: unknown, key: string): BoundData {
    if (!isBound(x)) return { of: x, at: [key] }
    return { ...dataOf(x), at: [...x.at, key] }
}

/** A form of an entry of a sub-contract given an owner's client capability of that entry, which it reads nothing of. */
export function givenForm(capability: unknown, form: unknown): BoundData {
    if (!isBound(capability)) return { of: capability, at: [], form }
    return { ...dataOf(capability), form }
}

/**
 * What a bound value, or a submitter with nothing bound, stands for, found in the browser: the capability, the form
 * when one is asked for, and the values bound for them. `ClientCapabilities` and `Submitter` made the place, each held
 * to what they bind by the compiler, which cannot follow a list of keys through it here: this is the one place that
 * is trusted.
 */
export function walked<Found>(given: BoundData | { readonly form: unknown }, { withForm }: { withForm: boolean }): Found {
    const found = partsOf(given)
    if (!isCapability(found.capability) || (withForm && !isForm(found.form))) {
        throw new Error(`No ${withForm ? 'form' : 'capability'} stands at ${placeOf(given)} of what was bound, so the `
            + 'place was not made by ClientCapabilities and Submitter, or it leads to a group.')
    }
    return found as Found
}

/** Whether a value was made by `ClientCapabilities` or `Submitter`, by the keys every such value holds. */
export function isBound(value: unknown): value is BoundData {
    return typeof value === 'object' && value !== null && 'of' in value && 'at' in value && Array.isArray(value.at)
}

type InputOf<Schema> = Schema extends z.ZodTypeAny ? z.input<Schema> : never

type NotToBind<Key extends string> = `${Key} is bound already, or taken by nothing here`

type BindingKeys = ['params', 'implementationParams', 'authorizerData']

type Listed<Keys, Order extends string[]> = Order extends [infer First extends string, ...infer Rest extends string[]]
    ? First extends Keys
        ? Listed<Keys, Rest> extends '' ? First : `${First}, ${Listed<Keys, Rest>}`
        : Listed<Keys, Rest>
    : ''

type ActionGivenByDefineCapabilities = (...args: never[]) => unknown

/** What the entry a capability implements says its action gives, and nothing of a capability of no entry. */
type ResultSaid<X> = [ImplementedSubEntryOf<X>] extends [never] ? unknown : ImplementedResult<X>

/** What a bound value carries of an entry that has an action, with the guard against retries of one that asks for it. */
type ActingOf<X> = X extends RetryGuarded ? Acting & RetryGuarded : Acting

/** What a bound value carries of an entry that has no action, as `defineCapabilities` gives the capability. */
type NotActing = { readonly action: undefined }

function partsOf(given: unknown) {
    if (!isBound(given)) {
        return { form: valueAt(given, 'form'), capability: valueAt(given, 'capability'), owner: {} }
    }
    const { of, form, at, params, implementationParams, authorizerData } = unnested(given)
    const found = at.reduce(valueAt, of)
    const owner: OwnerValues = {
        params,
        implementationParams,
        authorizerData: at.reduce(valueAt, authorizerData),
    }
    if (form !== undefined || isCapability(found)) return { form, capability: found, owner }
    return { form: valueAt(found, 'form'), capability: valueAt(found, 'capability'), owner }
}

/**
 * What a client file made, and a server file made more of through a reference to it, as the one value the same calls
 * give in one file: the server file's are the later ones.
 */
function unnested(given: BoundData): BoundData {
    if (!isBound(given.of)) return given
    const earlier = unnested(given.of)
    return {
        of: earlier.of,
        form: given.form === undefined ? earlier.form : given.form,
        at: [...earlier.at, ...given.at],
        params: given.params === undefined ? earlier.params : given.params,
        implementationParams: given.implementationParams === undefined
            ? earlier.implementationParams
            : given.implementationParams,
        authorizerData: given.authorizerData === undefined
            ? earlier.authorizerData
            : rootedAt(earlier.at, given.authorizerData),
    }
}

function isForm(found: unknown) {
    return ['Mount', 'Editable', 'Allowed'].every(part => typeof valueAt(found, part) === 'function')
}

function isCapability(found: unknown) {
    return typeof found === 'object' && found !== null && 'authorizer' in found
}

function placeOf(given: unknown) {
    const at = isBound(given) ? unnested(given).at : []
    return at.length > 0 ? at.join('.') : 'the top'
}

function dataOf({ of, form, at, params, implementationParams, authorizerData }: BoundData): BoundData {
    return { of, form, at, params, implementationParams, authorizerData }
}

function rootedAt(at: readonly string[], data: unknown): unknown {
    return at.reduceRight<unknown>((inner, key) => ({ [key]: inner }), data)
}

function valueAt(group: unknown, key: string): unknown {
    return typeof group === 'object' && group !== null && key in group
        ? Reflect.getOwnPropertyDescriptor(group, key)?.value
        : undefined
}
