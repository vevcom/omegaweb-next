import type { ActionReturn } from '@/services/actionTypes'
import type { ImplementedSubEntryOf, RetryGuarded, AnyEntryAuthorizer, ResultOf } from '@/services/serviceContract'
import type { BoundValue, BoundValues } from './bound'
import type { ReactNode } from 'react'
import type { z } from 'zod'

declare const boundWhat: unique symbol
declare const boundUnbound: unique symbol
declare const boundActions: unique symbol
declare const plainEntry: unique symbol

/**
 * A bound value that says in the types what it is, what is still to bind before it is used, and which of its entries
 * have an action. It crosses from a server component to a client one, and is made by `ClientCapabilities` and `Submitter`.
 */
export type Bound<What, Unbound, Actions = unknown> =
    & BoundValue
    & Carrying<Invariant<What>, Invariant<Unbound>, Actions>

/** Held in the types alone. `Actions` is covariant, so a value with more of them is taken where less is asked for. */
export type Carrying<WhatSaid, UnboundSaid, Actions = unknown> = {
    readonly [boundWhat]?: WhatSaid,
    readonly [boundUnbound]?: UnboundSaid,
    readonly [boundActions]?: () => Actions,
}

export type Invariant<Type> = (value: Type) => Type

/** `Side` is what `Form.Form` takes beside it. `Implementation` is the entry of a sub-contract it is the form of, if any. */
export type SubmitterWhat<Side, Implementation> = { readonly side: Side, readonly implementation: Implementation }

export type FormParts<Side, Capability> = {
    readonly Mount: (props: { capability: Capability, side: Side, values: BoundValues }) => ReactNode,
}

/** An entry that implements none of a sub-contract, which would say what a call of it takes and gives. */
export type PlainEntry<Params, Data, Result> = {
    readonly [plainEntry]: { readonly params: Params, readonly data: Data, readonly result: Result },
}

export type WhatOfBound<X> = X extends BoundValue & Carrying<Invariant<infer What>, unknown> ? What : never

export type UnboundOfBound<X> = X extends BoundValue & Carrying<unknown, Invariant<infer Unbound>> ? Unbound : never

/** Each value once: keys not known one by one are refused, since none of them could be told bound. */
export type ValuesToBind<Unbound, Key extends string> =
    & { readonly [Given in Key]: Given extends keyof Unbound ? Unbound[Given] : NotToBind<Given> }
    & (string extends Key ? 'Bound with keys known one by one' : unknown)

export type StillToBind<Keys, Binder extends string> = `Still to bind with ${Binder}: ${Listed<Keys, BindingKeys>}`

export type Flat<Type> = { [Key in keyof Type]: Type[Key] }

export type NothingUnbound = Record<never, never>

export type ParamsNeeded<Params> = [Params] extends [never] ? NothingUnbound : { params: Params }

export type ImplementedParams<Implementation> = InputOf<ImplementedSubEntryOf<Implementation>['params']>

type ImplementedData<Implementation> = InputOf<ImplementedSubEntryOf<Implementation>['data']>

type ImplementedResult<Implementation> = ResultOf<ImplementedSubEntryOf<Implementation>>

export type EntryParams<What> = What extends PlainEntry<infer Params, unknown, unknown> ? Params : ImplementedParams<What>

export type EntryData<What> = What extends PlainEntry<unknown, infer Data, unknown> ? Data : ImplementedData<What>

export type EntryResult<What> =
    What extends PlainEntry<unknown, unknown, infer Result> ? Result : ImplementedResult<What>

/** Never for a group. */
export type EntryOf<What> = What extends PlainEntry<unknown, unknown, unknown> ? What : ImplementedSubEntryOf<What>

export type NoEntry = 'No entry\'s client capability, as ClientCapabilities.under(fooClientCapabilities, key) gives one'

export type CallableEntry<What, Actions> = [EntryOf<What>] extends [never]
    ? NoEntry
    : [Actions] extends [Acting] ? unknown
    : 'Never called: no action that gives what its entry says, or not named as called where it was handed over'

export type Acting = { readonly action: ActionGivenByDefineCapabilities }

export type Giving<Result> = { readonly action: (...args: never[]) => Promise<ActionReturn<Result>> }

/** Grouped as the capabilities are. One whose action gives another shape than its entry says has none to call. */
export type ActionsOf<X> = X extends BoundValue & Carrying<unknown, unknown, infer Actions>
    ? Actions
    : X extends { readonly authorizer: AnyEntryAuthorizer }
        ? X extends Acting & Giving<ResultSaid<X>> ? ActingOf<X> : NotActing
        : { readonly [Key in keyof X]: ActionsOf<X[Key]> }

type InputOf<Schema> = Schema extends z.ZodTypeAny ? z.input<Schema> : never

type NotToBind<Key extends string> = `${Key} is bound already, or taken by nothing here`

type BindingKeys = ['params', 'implementationParams', 'authorizerData']

type Listed<Keys, Order extends string[]> = Order extends [infer First extends string, ...infer Rest extends string[]]
    ? First extends Keys
        ? Listed<Keys, Rest> extends '' ? First : `${First}, ${Listed<Keys, Rest>}`
        : Listed<Keys, Rest>
    : ''

type ActionGivenByDefineCapabilities = (...args: never[]) => unknown

type ResultSaid<X> = [ImplementedSubEntryOf<X>] extends [never] ? unknown : ImplementedResult<X>

type ActingOf<X> = X extends RetryGuarded ? Acting & RetryGuarded : Acting

type NotActing = { readonly action: undefined }
