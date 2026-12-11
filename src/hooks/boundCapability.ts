import type { ActionReturn } from '@/services/actionTypes'
import type { ImplementedSubEntryOf, RetryGuarded, Rule, ResultOf } from '@/services/serviceContract'
import type { z } from 'zod'

declare const boundWhat: unique symbol
declare const boundUnbound: unique symbol
declare const boundActions: unique symbol

/**
 * A submitter, or an owner's capabilities, with what is bound to it so far and the place in it that this value stands
 * for. It is plain data, so it crosses from a server component to a client one, and `of` and `form` are never read
 * where it is made, so either may be a reference to an export of a `'use client'` file. In the types it carries what
 * it is, `What`, what is still to bind before it is used, `Unbound`, and which of its entries have an action,
 * `Actions`. `Form.bind`, `Form.under` and `Form.implement` make it, and `Form.Form`, its gates and `useAction` open it.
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

/** The capability of an owner whose implementation takes no implementation params and whose rule needs no data. */
export type NothingToBind<Implementation> = Implementation & {
    readonly authorizer: Rule & { readonly missingData: never },
    readonly implementationParams: undefined,
}

/** What is still to bind of a capability or a form that takes these params. */
export type ParamsNeeded<Params> = [Params] extends [never] ? NothingUnbound : { params: Params }

/** Nothing still to bind. */
export type NothingUnbound = Record<never, never>

/** The params of the entry of a sub-contract that an owner's capability implements, never when it takes none. */
export type ImplementedParams<Implementation> = InputOf<ImplementedSubEntryOf<Implementation>['params']>

/** The data of the entry of a sub-contract that an owner's capability implements, never when it takes none. */
export type ImplementedData<Implementation> = InputOf<ImplementedSubEntryOf<Implementation>['data']>

/** What the action of the entry of a sub-contract that an owner's capability implements gives. */
export type ImplementedResult<Implementation> = ResultOf<ImplementedSubEntryOf<Implementation>>

/**
 * Refuses, with a sentence in its place, what is called as an owner's capability of an entry of a sub-contract but
 * implements no such entry, as a plain capability, or has no action: one `defineCapabilities` gave none, or one not
 * named as called by the prop it came through. A capability as it is has one by its own `action`, which gives what
 * its entry says, and a bound one by the `Actions` it carries.
 */
export type CallableEntry<Implementation, Actions> = [ImplementedSubEntryOf<Implementation>] extends [never]
    ? 'No owner\'s capability of an entry: a plain one is given to useAction(capability, { authorizerData })'
    : [Implementation] extends [Acting]
        ? [Implementation] extends [Giving<ImplementedResult<Implementation>>] ? unknown
            : 'Its action gives another shape than its entry says'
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
    : X extends { readonly authorizer: Rule }
        ? X extends Acting & Giving<ResultSaid<X>> ? ActingOf<X> : NotActing
        : { readonly [Key in keyof X]: ActionsOf<X[Key]> }

/** The values bound, as the code that reads them sees them. */
export type OwnerValues = {
    readonly params?: unknown,
    readonly implementationParams?: unknown,
    readonly authorizerData?: unknown,
}

/**
 * What a bound value, or a submitter with nothing bound, stands for, found in the browser: the capability, the form
 * when one is asked for, and the values bound for them. `Form.bind`, `Form.under` and `Form.implement` made the
 * place, each held to what they bind by the compiler, which cannot follow a list of keys through it here: this is
 * the one place that is trusted.
 */
export function walked<Found>(given: BoundData | { readonly form: unknown }, { withForm }: { withForm: boolean }): Found {
    const found = partsOf(given)
    if (!isCapability(found.capability) || (withForm && !isForm(found.form))) {
        throw new Error(`No ${withForm ? 'form' : 'capability'} stands at ${placeOf(given)} of what was bound, so the `
            + 'place was not made by Form.bind, Form.under and Form.implement, or it leads to a group.')
    }
    return found as Found
}

/** Whether a value was made by `Form.bind`, `Form.under` or `Form.implement`, by the keys every such value holds. */
export function isBound(value: unknown): value is BoundData {
    return typeof value === 'object' && value !== null && 'of' in value && 'at' in value && Array.isArray(value.at)
}

type InputOf<Schema> = Schema extends z.ZodTypeAny ? z.input<Schema> : never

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
    const found = given.at.reduce(valueAt, given.of)
    const owner: OwnerValues = {
        params: given.params,
        implementationParams: given.implementationParams,
        authorizerData: given.at.reduce(valueAt, given.authorizerData),
    }
    if (given.form !== undefined || isCapability(found)) return { form: given.form, capability: found, owner }
    return { form: valueAt(found, 'form'), capability: valueAt(found, 'capability'), owner }
}

function isForm(found: unknown) {
    return ['Mount', 'Editable', 'Allowed'].every(part => typeof valueAt(found, part) === 'function')
}

function isCapability(found: unknown) {
    return typeof found === 'object' && found !== null && 'authorizer' in found
}

function placeOf(given: unknown) {
    return isBound(given) && given.at.length > 0 ? given.at.join('.') : 'the top'
}

function valueAt(group: unknown, key: string): unknown {
    return typeof group === 'object' && group !== null && key in group
        ? Reflect.getOwnPropertyDescriptor(group, key)?.value
        : undefined
}
