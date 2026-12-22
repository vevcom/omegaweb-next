import { atTheTop, bindValues, stepUnder } from '@/lib/capabilities/bound'
import type {
    Acting,
    ActionsOf,
    Bound,
    BoundData,
    EntryParams,
    Flat,
    Invariant,
    NothingUnbound,
    ParamsNeeded,
    PlainEntry,
    SubmitterWhat,
    UnboundOfBound,
    ValuesToBind,
    WhatOfBound,
} from '@/lib/capabilities/bound'
import type {
    AnySubContractEntry,
    ImplementationOf,
    Implementing,
    AnyEntryAuthorizer,
    EntryAuthorizerData,
} from '@/services/serviceContract'
import type { ActionReturn } from '@/services/actionTypes'
import type { z } from 'zod'

declare const capabilitiesAt: unique symbol

/**
 * An owner's capabilities as the browser is handed them, which knows nothing of forms. `ClientCapabilities.from` makes
 * them from a service's whole capabilities, once, in the service's `'use client'` file `clientCapabilities.ts` beside
 * its `capabilities.ts`, so a server component holds a reference to that export, which it cannot read but may hand
 * on. `ClientCapabilities.under` steps down to the part under a key, and `ClientCapabilities.bind` binds the owner's
 * implementation params, the authorizer data and an entry's params, in as many stages as there are places that know
 * them. Each takes only what `from`, `under` and `bind` made, and gives plain data. A sub-service's component asks for
 * `ClientCapabilities.Of<Entry>` or `ClientCapabilities.Of<SubContract>`, which name nothing of the
 * owner.
 */
export const ClientCapabilities = { from, under, bind }

export namespace ClientCapabilities {
    /**
     * An owner's client capabilities of an entry of a sub-contract, or of a whole sub-contract in its shape, as a
     * sub-service's component asks for them: the owner's implementation params and authorizer data are given, and
     * each entry's params are still to bind, by the component. `Called` names the entries of a sub-contract the
     * component calls, by their keys and a group's by its key, as `'update' | 'sections.cmsImage'`, all of them when
     * it is left out, and an owner that gave one of them no action is refused, as one that gave an entry no action
     * is. One that is not named is not called through it.
     */
    export type Of<EntryOrSubContract, Called extends CalledPathOf<EntryOrSubContract> = CalledPathOf<EntryOrSubContract>> =
        EntryOrSubContract extends AnySubContractEntry
            ? Bound<ImplementationOf<EntryOrSubContract>, ParamsNeeded<SchemaInput<EntryOrSubContract['params']>>, Acting>
            : Bound<WhatOfSubContract<EntryOrSubContract>, NothingUnbound, ActionsCalled<EntryOrSubContract, Called>>

    /**
     * The client capability of a plain entry that has an action, by what a call of it takes and gives and what is still
     * to bind of it, as code that takes an entry of that shape from any service asks for it.
     */
    export type OfPlain<Params, Data, Result, Unbound> = Bound<PlainEntry<Params, Data, Result>, Unbound, Acting>
}

/**
 * The entries and groups of a sub-contract, by their keys and those of the groups that lead to them, and none of an
 * entry.
 */
export type CalledPathOf<SubContract> = SubContract extends AnySubContractEntry ? never : {
    [Key in GroupKeyOfSubContract<SubContract>]: SubContract[Key] extends AnySubContractEntry
        ? Key
        : Key | `${Key}.${CalledPathOf<SubContract[Key]>}`
}[GroupKeyOfSubContract<SubContract>]

/**
 * A service's whole capabilities as the browser is handed them. It is called once for a service, at the top of its
 * `'use client'` file, and what it gives is stepped down in with `under` before anything is bound to it.
 */
function from<Capabilities extends object>(capabilities: Capabilities): At<Capabilities> {
    return atTheTop(capabilities)
}

/**
 * The part under a key of an owner's client capabilities: of a place nothing is bound to yet, what is still to bind
 * is that of the part stepped into, and below what is bound, the part of it under the key.
 */
function under<X, Key extends GroupKeyOf<WhatOfBound<X>>>(x: X & MadeByClientCapabilities<X>, key: Key): Under<X, Key> {
    return stepUnder(x, key)
}

/** Binds values to client capabilities, or to those bound already: those still to bind, each once. */
function bind<X, Key extends string>(
    x: X & MadeByClientCapabilities<X>,
    values: ValuesToBind<UnboundOfBound<X>, Key>,
): Bound<WhatOfBound<X>, Flat<Omit<UnboundOfBound<X>, Key>>, ActionsOf<X>> {
    return bindValues(x, values)
}

/**
 * The capabilities at a place nothing is bound to yet, which carry their own type, so a step down works out what is
 * still to bind of the part stepped into, and not of the whole.
 */
type At<Capabilities> = Placed<
    WhatOfCapabilities<Capabilities>,
    UnboundOfCapabilities<Capabilities>,
    ActionsOf<Capabilities>,
    Capabilities
>

/** A bound value, and the capabilities at its place while nothing is bound to it, and unknown after. */
type Placed<What, Unbound, Actions, Capabilities> =
    & Bound<What, Unbound, Actions>
    & { readonly [capabilitiesAt]?: Invariant<Capabilities> }

type Under<X, Key extends string> = Placed<
    WhatOfBound<X>[Key & keyof WhatOfBound<X>],
    unknown extends CapabilitiesOf<X>
        ? UnboundUnder<UnboundOfBound<X>, Key, WhatOfBound<X>[Key & keyof WhatOfBound<X>]>
        : UnboundOfCapabilities<CapabilitiesOf<X>[Key & keyof CapabilitiesOf<X>]>,
    ActionsUnder<ActionsOf<X>, Key>,
    unknown extends CapabilitiesOf<X> ? unknown : CapabilitiesOf<X>[Key & keyof CapabilitiesOf<X>]
>

type CapabilitiesOf<X> = X extends { readonly [capabilitiesAt]?: Invariant<infer Capabilities> } ? Capabilities : unknown

/** Refuses what `ClientCapabilities` did not make: a service's capabilities as they are, and a submitter. */
type MadeByClientCapabilities<X> = X extends { readonly form: unknown }
    ? 'A submitter is bound with Submitter.bind'
    : X extends BoundData
        ? WhatOfBound<X> extends SubmitterWhat<unknown, unknown>
            ? 'A submitter is bound with Submitter.bind'
            : unknown
        : 'Made by ClientCapabilities.from(fooCapabilities) in the clientCapabilities.ts of its service'

type SchemaInput<Schema> = Schema extends z.ZodTypeAny ? z.input<Schema> : never

/** What a component that calls these entries asks of the actions an owner's client capabilities carry. */
type ActionsCalled<SubContract, Called> = {
    readonly [Key in GroupKeyOfSubContract<SubContract> as [CalledUnder<Called, Key>] extends [never] ? never : Key]:
        SubContract[Key] extends AnySubContractEntry ? Acting : ActionsCalled<SubContract[Key], CalledUnder<Called, Key>>
}

/** What is named under a key: all of it when the key itself is named, and otherwise the rest of each path through it. */
type CalledUnder<Called, Key extends string> = Key extends Called
    ? string
    : Called extends `${Key}.${infer Rest}` ? Rest : never

type WhatOfSubContract<SubContract> = {
    readonly [Key in GroupKeyOfSubContract<SubContract>]: SubContract[Key] extends AnySubContractEntry
        ? ImplementationOf<SubContract[Key]>
        : WhatOfSubContract<SubContract[Key]>
}

type GroupKeyOfSubContract<SubContract> = Exclude<keyof SubContract & string, 'implement'>

/**
 * What a service's capabilities are, grouped as they are: the entry of a sub-contract each implements, by the mark it
 * carries, and of a plain one what its schemas take and its action gives.
 */
type WhatOfCapabilities<Capabilities> = Capabilities extends { readonly authorizer: AnyEntryAuthorizer }
    ? WhatOfCapability<Capabilities>
    : { readonly [Key in keyof Capabilities]: WhatOfCapabilities<Capabilities[Key]> }

type WhatOfCapability<Capability> = Capability extends Implementing<infer SubMark>
    ? Implementing<SubMark>
    : PlainEntry<SchemaUnder<Capability, 'params'>, SchemaUnder<Capability, 'data'>, ResultOfAction<Capability>>

type SchemaUnder<Capability, Key extends string> =
    Capability extends Readonly<Record<Key, infer Schema>> ? SchemaInput<Schema> : never

type ResultOfAction<Capability> =
    Capability extends { readonly action: (...args: never[]) => Promise<ActionReturn<infer Result>> } ? Result : unknown

type ActionsUnder<Actions, Key> = Actions extends unknown ? Key extends keyof Actions ? Actions[Key] : unknown : never

/**
 * What an owner's capabilities need bound: one value of implementation params for all, and the authorizer data of
 * each entry whose authorizer needs data, grouped as the capabilities are. A single capability needs its params too.
 */
type UnboundOfCapabilities<Capabilities> = Flat<
    & ImplementationParamsNeeded<ImplementationParamsIn<Capabilities>>
    & (NeedsData<Capabilities> extends true ? { authorizerData: AuthorizerDataIn<Capabilities> } : NothingUnbound)
    & (Capabilities extends { readonly authorizer: AnyEntryAuthorizer }
        ? ParamsNeeded<EntryParams<WhatOfCapability<Capabilities>>>
        : NothingUnbound)
>

type ImplementationParamsNeeded<ImplementationParams> = [ImplementationParams] extends [never]
    ? NothingUnbound
    : { implementationParams: SameForAll<ImplementationParams> }

type ImplementationParamsIn<Capabilities> = Capabilities extends {
    readonly authorizer: AnyEntryAuthorizer,
    readonly implementationParams: infer Schema,
} ? SchemaInput<Schema> : { [Key in keyof Capabilities]: ImplementationParamsIn<Capabilities[Key]> }[keyof Capabilities]

/**
 * One value of implementation params is bound for the whole object, so capabilities that take different ones are
 * refused together: each of an owner's implementations is bound as an object of its own.
 */
type SameForAll<ImplementationParams> = [Differs<ImplementationParams>] extends [false] ? ImplementationParams : never

type Differs<Params, All = Params> = Params extends unknown ? [All] extends [Params] ? false : true : never

/** Whether an authorizer needs data is read from what it is missing, since the data of one that needs none is any. */
type NeedsData<Capabilities> = Capabilities extends { readonly authorizer: infer EntryAuthorizer extends AnyEntryAuthorizer }
    ? [EntryAuthorizer['missingData']] extends [never] ? false : true
    : true extends { [Key in keyof Capabilities]: NeedsData<Capabilities[Key]> }[keyof Capabilities] ? true : false

type AuthorizerDataIn<Capabilities> =
    Capabilities extends { readonly authorizer: infer EntryAuthorizer extends AnyEntryAuthorizer }
        ? EntryAuthorizerData<EntryAuthorizer>
        : {
            [Key in keyof Capabilities as NeedsData<Capabilities[Key]> extends true ? Key : never]:
                AuthorizerDataIn<Capabilities[Key]>
        }

/**
 * What is still to bind of the part under a key: the implementation params, its part of the authorizer data, and its
 * params.
 */
type UnboundUnder<Unbound, Key, What> = Flat<
    & Pick<Unbound, Extract<keyof Unbound, 'implementationParams'>>
    & (Unbound extends { authorizerData: infer Data }
        ? Key extends keyof Data ? { authorizerData: Data[Key] } : NothingUnbound
        : NothingUnbound)
    & (What extends EntryWhat ? ParamsNeeded<EntryParams<What>> : NothingUnbound)
>

/** The keys of a group, and none of an entry or a submitter. */
type GroupKeyOf<What> = What extends EntryWhat | SubmitterWhat<unknown, unknown>
    ? never
    : keyof What & string

/** What the client capability of one entry is, and no group's. */
type EntryWhat = Implementing<unknown> | PlainEntry<unknown, unknown, unknown>
