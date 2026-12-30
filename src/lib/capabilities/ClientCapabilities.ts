import { after, atTheTop } from '@/lib/capabilities/bound'
import type {
    Acting,
    ActionsOf,
    Bound,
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
} from '@/lib/capabilities/boundTypes'
import type { BoundValue } from '@/lib/capabilities/bound'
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
 * An owner's capabilities as the browser is handed them. `from` makes them, once, in the service's `'use client'` file
 * `clientCapabilities.ts`. `under` steps down to the part under a key, and `bind` binds implementation params,
 * authorizer data and an entry's params, in as many stages as there are places that know them. Each gives plain data
 * and reads none of what it is given, so a server component may call them on a reference to that file's export.
 */
export const ClientCapabilities = { from, under, bind }

export namespace ClientCapabilities {
    /**
     * What a sub-service's component asks for of an entry, or of a whole sub-contract, with only each entry's params
     * still to bind. `Called` names the entries it calls, by their keys and a group's by its key, as
     * `'update' | 'sections.cmsImage'`, all of them when it is left out: an owner that gave one no action is refused,
     * and one that is not named is not called through it.
     */
    export type Of<EntryOrSubContract, Called extends CalledPathOf<EntryOrSubContract> = CalledPathOf<EntryOrSubContract>> =
        EntryOrSubContract extends AnySubContractEntry
            ? Bound<ImplementationOf<EntryOrSubContract>, ParamsNeeded<SchemaInput<EntryOrSubContract['params']>>, Acting>
            : Bound<WhatOfSubContract<EntryOrSubContract>, NothingUnbound, ActionsCalled<EntryOrSubContract, Called>>
}

/** The keys of the entries and groups, each with those of the groups that lead to it. */
export type CalledPathOf<SubContract> = SubContract extends AnySubContractEntry ? never : {
    [Key in GroupKeyOfSubContract<SubContract>]: SubContract[Key] extends AnySubContractEntry
        ? Key
        : Key | `${Key}.${CalledPathOf<SubContract[Key]>}`
}[GroupKeyOfSubContract<SubContract>]

function from<Capabilities extends object>(capabilities: Capabilities): At<Capabilities> {
    return atTheTop(capabilities)
}

function under<X, Key extends GroupKeyOf<WhatOfBound<X>>>(x: X & MadeByClientCapabilities<X>, key: Key): Under<X, Key> {
    return after(x, { under: key })
}

function bind<X, Key extends string>(
    x: X & MadeByClientCapabilities<X>,
    values: ValuesToBind<UnboundOfBound<X>, Key>,
): Bound<WhatOfBound<X>, Flat<Omit<UnboundOfBound<X>, Key>>, ActionsOf<X>> {
    return after(x, { bind: values })
}

/** The capabilities at a place nothing is bound to yet. */
type At<Capabilities> = Placed<
    WhatOfCapabilities<Capabilities>,
    UnboundOfCapabilities<Capabilities>,
    ActionsOf<Capabilities>,
    Capabilities
>

/** While nothing is bound it carries `Capabilities`, so a step down works out what is still to bind of that part alone. */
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

type MadeByClientCapabilities<X> = X extends BoundValue
    ? WhatOfBound<X> extends SubmitterWhat<unknown, unknown>
        ? 'A submitter is bound with Submitter.bind'
        : unknown
    : 'Made by ClientCapabilities.from(fooCapabilities) in the clientCapabilities.ts of its service'

type SchemaInput<Schema> = Schema extends z.ZodTypeAny ? z.input<Schema> : never

type ActionsCalled<SubContract, Called> = {
    readonly [Key in GroupKeyOfSubContract<SubContract> as [CalledUnder<Called, Key>] extends [never] ? never : Key]:
        SubContract[Key] extends AnySubContractEntry ? Acting : ActionsCalled<SubContract[Key], CalledUnder<Called, Key>>
}

/** All that is under a key when the key itself is named, and otherwise the rest of each path through it. */
type CalledUnder<Called, Key extends string> = Key extends Called
    ? string
    : Called extends `${Key}.${infer Rest}` ? Rest : never

type WhatOfSubContract<SubContract> = {
    readonly [Key in GroupKeyOfSubContract<SubContract>]: SubContract[Key] extends AnySubContractEntry
        ? ImplementationOf<SubContract[Key]>
        : WhatOfSubContract<SubContract[Key]>
}

type GroupKeyOfSubContract<SubContract> = Exclude<keyof SubContract & string, 'implement'>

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

/** One value is bound for them all, so capabilities that take different ones are refused together. */
type SameForAll<ImplementationParams> = [Differs<ImplementationParams>] extends [false] ? ImplementationParams : never

type Differs<Params, All = Params> = Params extends unknown ? [All] extends [Params] ? false : true : never

/** Read from what the authorizer is missing, since the data of one that needs none is any. */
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

type UnboundUnder<Unbound, Key, What> = Flat<
    & Pick<Unbound, Extract<keyof Unbound, 'implementationParams'>>
    & (Unbound extends { authorizerData: infer Data }
        ? Key extends keyof Data ? { authorizerData: Data[Key] } : NothingUnbound
        : NothingUnbound)
    & (What extends EntryWhat ? ParamsNeeded<EntryParams<What>> : NothingUnbound)
>

type GroupKeyOf<What> = What extends EntryWhat | SubmitterWhat<unknown, unknown>
    ? never
    : keyof What & string

type EntryWhat = Implementing<unknown> | PlainEntry<unknown, unknown, unknown>
