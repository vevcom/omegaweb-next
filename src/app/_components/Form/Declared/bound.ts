import { isBound } from '@/hooks/boundCapability'
import type {
    Acting,
    ActionsOf,
    Bound,
    BoundData,
    CallableEntry,
    Carrying,
    Giving,
    ImplementedParams,
    Invariant,
    NothingToBind,
    NothingUnbound,
    OwnerValues,
    ParamsNeeded,
} from '@/hooks/boundCapability'
import type {
    AnySubContractEntry,
    ImplementationOf,
    Implementing,
    ResultOf,
    Rule,
    RuleData,
} from '@/services/serviceContract'
import type { z } from 'zod'

declare const formOfEntry: unique symbol

/**
 * Binds values to a submitter or an owner's capabilities, or to one bound already: those still to bind, each once.
 * It reads nothing of what it binds, so a server component may bind a reference to an export of a client file.
 */
export function bind<X, Key extends string>(
    x: X & Bindable<X>,
    values:
        & { readonly [Given in Key]: Given extends keyof UnboundOf<X> ? UnboundOf<X>[Given] : NotToBind<Given> }
        & KeysKnown<Key>,
): Bound<WhatOf<X>, Flat<Omit<UnboundOf<X>, Key>>, ActionsIn<X>> {
    const given: OwnerValues = values
    if (!isBound(x)) return { of: x, at: [], ...given }
    const { authorizerData, ...rest } = given
    return {
        ...dataOf(x),
        ...rest,
        ...(authorizerData === undefined ? {} : { authorizerData: rootedAt(x.at, authorizerData) }),
    }
}

/**
 * The part under a key of what is bound, or of an owner's capabilities with nothing to bind. It reads nothing of what
 * it steps in, so a server component may call it.
 */
export function under<X, Key extends GroupKeyOf<WhatOf<X>>>(
    x: X & BoundOrNothingToBind<X>,
    key: Key,
): Bound<WhatOf<X>[Key], UnboundUnder<UnboundOf<X>, Key, WhatOf<X>[Key]>, ActionsUnder<ActionsIn<X>, Key>> {
    if (!isBound(x)) return { of: x, at: [key] }
    return { ...dataOf(x), at: [...x.at, key] }
}

/**
 * The form of an entry of a sub-contract given the owner's capability of that entry, bound or with nothing to bind,
 * which is a bound submitter. It reads neither, so it makes no component and may be called at any render, and a server
 * component may give it a form or a capability that is a reference to an export of a client file.
 */
export function implement<
    Implementation,
    What,
    Capability extends BoundWhatever<NoInfer<Implementation>> | NothingToBind<NoInfer<Implementation>>,
>(
    form: SubSubmitter<Implementation, What>,
    capability: Capability & CallableEntry<ImplementationIn<Capability>, ActionsIn<Capability>>,
): Bound<What, UnboundOf<Capability>> {
    if (!isBound(capability)) return { of: capability, at: [], form }
    return { ...dataOf(capability), form }
}

/** A plain form's submitter, as `Form.Submitter` gives it, with what it is and what it still needs bound. */
export type Submitter<What, Unbound> = SubmitterData & Carrying<Invariant<What>, Invariant<Unbound>>

/**
 * A form of an entry of a sub-contract, as `Form.SubSubmitter` gives it: the form's parts, each given the capability
 * where it is mounted, which `Form.implement` gives an owner's capability of the entry it implements.
 */
export type SubSubmitter<Implementation, What> = {
    readonly Mount: unknown,
    readonly Editable: unknown,
    readonly Allowed: unknown,
    readonly [formOfEntry]?: Invariant<[Implementation, What]>,
}

/**
 * What a submitter is: the form's side, what `Form.Form` takes beside it, and the entry of a sub-contract it is the
 * form of, which for a plain form is none.
 */
export type SubmitterWhat<Side, Implementation> = { readonly side: Side, readonly implementation: Implementation }

/**
 * A submitter that `Form.Form` mounts: bound, or a plain one with nothing bound, of which `Side` is what the tag
 * takes beside it, and `Unbound` what is still to bind.
 */
export type Mountable<Side, Implementation, Unbound> =
    | Bound<SubmitterWhat<Side, Implementation>, Unbound>
    | Submitter<SubmitterWhat<Side, Implementation>, Unbound>

/** A submitter of any form, bound or plain, whose rule's data is bound, of which only a gate is rendered. */
export type Gated = (BoundData | SubmitterData) & Carrying<
    (value: never) => SubmitterWhat<unknown, unknown>,
    (value: never) => { readonly [key: string]: unknown, readonly authorizerData?: never }
>

/** Refuses a submitter with something still to bind, and names what. */
export type NothingLeftToBind<Unbound> = [keyof Unbound] extends [never] ? unknown : StillToBind<keyof Unbound>

/** A gate decides only the rule, so it takes a submitter whose rule's data is bound, with or without its params. */
export type RuleDataBound<Unbound> = 'authorizerData' extends keyof Unbound ? StillToBind<'authorizerData'> : unknown

/**
 * The capability of an owner's implementation of an entry of a sub-contract, with the owner's implementation params
 * and the rule's data bound, which is all of the owner that a sub-service's component needs. What is still to bind is
 * the entry's params. It is called, so an owner that gave the entry no action is refused.
 */
export type BoundCapability<Entry extends AnySubContractEntry> =
    | Bound<ImplementationOf<Entry>, ParamsNeeded<SchemaInput<Entry['params']>>, Acting>
    | (NothingToBind<ImplementationOf<Entry>> & Giving<ResultOf<Entry>>)

/**
 * The capabilities of an owner's implementation of a whole sub-contract, bound as `BoundCapability` is. `Called` names
 * the entries the component calls, by their keys and a group's by its key, as `'update' | 'sections.cmsImage'`, all of
 * them when it is left out. An owner that gave one of them no action is refused, and one that is not named is not
 * called through it.
 */
export type BoundCapabilities<SubContract, Called extends CalledPathOf<SubContract> = CalledPathOf<SubContract>> =
    | Bound<WhatOfSubContract<SubContract>, NothingUnbound, ActionsCalled<SubContract, Called>>
    | NothingToBindGroup<SubContract, Called>

/** The entries and groups of a sub-contract, by their keys and those of the groups that lead to them. */
export type CalledPathOf<SubContract> = {
    [Key in GroupKeyOfSubContract<SubContract>]: SubContract[Key] extends AnySubContractEntry
        ? Key
        : Key | `${Key}.${CalledPathOf<SubContract[Key]>}`
}[GroupKeyOfSubContract<SubContract>]

/** A form of a sub-contract's entry given an owner's bound capability: its params are what is still to bind. */
export type Implemented<Form> = Form extends SubSubmitter<infer Implementation, infer What>
    ? Bound<What, ParamsNeeded<ImplementedParams<Implementation>>>
    : never

/** What a plain capability needs bound: its params, implementation params and rule's data, each when it takes them. */
export type CapabilityNeeds<Params, EntryRule extends Rule, ImplementationParams> = Flat<
    & ParamsNeeded<Params>
    & ([ImplementationParams] extends [never] ? NothingUnbound : { implementationParams: ImplementationParams })
    & ([EntryRule['missingData']] extends [never] ? NothingUnbound : { authorizerData: RuleData<EntryRule> })
>

/** What a plain submitter holds at run time: its form's parts and its capability. */
type SubmitterData = { readonly form: unknown, readonly capability: unknown }

/** What may be bound: something bound already, a plain submitter, or an owner's capability or capabilities. */
type WhatOf<X> = X extends (BoundData | SubmitterData) & Carrying<Invariant<infer What>, unknown>
    ? What
    : WhatOfCapabilities<X>

type UnboundOf<X> = X extends (BoundData | SubmitterData) & Carrying<unknown, Invariant<infer Unbound>>
    ? Unbound
    : UnboundOfCapabilities<X>

/** Refuses what is neither a submitter, nor bound already, nor an owner's capability or capabilities of a sub-contract. */
type Bindable<X> = X extends BoundData | SubmitterData
    ? unknown
    : OfAnOwner<X> extends true
        ? unknown
        : 'Not bound by Form.bind: a plain capability is given to useAction(capability, { authorizerData })'

/** Whether every capability in it implements an entry of a sub-contract. */
type OfAnOwner<Capabilities> = Capabilities extends { readonly authorizer: Rule }
    ? Capabilities extends Implementing<unknown> ? true : false
    : false extends { [Key in keyof Capabilities]: OfAnOwner<Capabilities[Key]> }[keyof Capabilities] ? false : true

/** Refuses values whose keys are not known one by one, since none of them could be told bound. */
type KeysKnown<Key extends string> = string extends Key ? 'Bound by Form.bind with keys known one by one' : unknown

/** What a key that is bound already, or that nothing here takes, is given in place of a value: a sentence. */
type NotToBind<Key extends string> = `${Key} is bound already, or taken by nothing here`

/** What is asked for in place of a submitter with something still to bind: a sentence that names all of it. */
type StillToBind<Keys> = `Still to bind with Form.bind: ${Listed<Keys, BindingKeys>}`

type BindingKeys = ['params', 'implementationParams', 'authorizerData']

type Listed<Keys, Order extends string[]> = Order extends [infer First extends string, ...infer Rest extends string[]]
    ? First extends Keys
        ? Listed<Keys, Rest> extends '' ? First : `${First}, ${Listed<Keys, Rest>}`
        : Listed<Keys, Rest>
    : ''

/** An owner's capabilities with something to bind are bound before they are stepped down in. */
type BoundOrNothingToBind<X> = X extends BoundData
    ? unknown
    : [keyof UnboundOf<X>] extends [never] ? unknown : StillToBind<keyof UnboundOf<X>>

/** A bound value of what it is, whatever is still to bind. */
type BoundWhatever<What> = BoundData & Carrying<Invariant<What>, (value: never) => unknown>

type Flat<Type> = { [Key in keyof Type]: Type[Key] }

type SchemaInput<Schema> = Schema extends z.ZodTypeAny ? z.input<Schema> : never

type NothingToBindGroup<SubContract, Called> = {
    readonly [Key in GroupKeyOfSubContract<SubContract>]: SubContract[Key] extends AnySubContractEntry
        ? NothingToBind<ImplementationOf<SubContract[Key]>> & GivingWhenCalled<SubContract[Key], CalledUnder<Called, Key>>
        : NothingToBindGroup<SubContract[Key], CalledUnder<Called, Key>>
}

/** An entry a component calls has an action that gives what the entry says, and one it does not call may have none. */
type GivingWhenCalled<Entry, Called> = [Called] extends [never] ? unknown : Giving<ResultOf<Entry>>

/** What a component that calls these entries asks of the actions an owner's bound capabilities carry. */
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

/** The entries an owner's capabilities implement, by the mark each capability carries, grouped as they are. */
type WhatOfCapabilities<Capabilities> = Capabilities extends { readonly authorizer: Rule }
    ? ImplementationOfCapability<Capabilities>
    : { readonly [Key in keyof Capabilities]: WhatOfCapabilities<Capabilities[Key]> }

type ImplementationOfCapability<Capability> = Capability extends Implementing<infer SubMark> ? Implementing<SubMark> : never

/** Which entries have an action, of a submitter none, since its form was checked for one where it was declared. */
type ActionsIn<X> = X extends SubmitterData ? unknown : ActionsOf<X>

type ActionsUnder<Actions, Key> = Actions extends unknown ? Key extends keyof Actions ? Actions[Key] : unknown : never

/** What a capability implements, bound or as it is. */
type ImplementationIn<Capability> = Capability extends BoundData & Carrying<Invariant<infer What>, unknown>
    ? What
    : Capability

/**
 * What an owner's capabilities need bound: one value of implementation params for all, and the data of each rule
 * that needs data, grouped as the capabilities are. A single capability needs its params too.
 */
type UnboundOfCapabilities<Capabilities> = Flat<
    & ImplementationParamsNeeded<ImplementationParamsIn<Capabilities>>
    & (NeedsData<Capabilities> extends true ? { authorizerData: RuleDataIn<Capabilities> } : NothingUnbound)
    & (Capabilities extends { readonly authorizer: Rule }
        ? ParamsNeeded<ImplementedParams<ImplementationOfCapability<Capabilities>>>
        : NothingUnbound)
>

type ImplementationParamsNeeded<ImplementationParams> = [ImplementationParams] extends [never]
    ? NothingUnbound
    : { implementationParams: SameForAll<ImplementationParams> }

type ImplementationParamsIn<Capabilities> = Capabilities extends {
    readonly authorizer: Rule,
    readonly implementationParams: infer Schema,
} ? SchemaInput<Schema> : { [Key in keyof Capabilities]: ImplementationParamsIn<Capabilities[Key]> }[keyof Capabilities]

/**
 * One value of implementation params is bound for the whole object, so capabilities that take different ones are
 * refused together: each of an owner's implementations is bound as an object of its own.
 */
type SameForAll<ImplementationParams> = [Differs<ImplementationParams>] extends [false] ? ImplementationParams : never

type Differs<Params, All = Params> = Params extends unknown ? [All] extends [Params] ? false : true : never

/** Whether a rule needs data is read from what it is missing, since the data of a rule that needs none is any. */
type NeedsData<Capabilities> = Capabilities extends { readonly authorizer: infer EntryRule extends Rule }
    ? [EntryRule['missingData']] extends [never] ? false : true
    : true extends { [Key in keyof Capabilities]: NeedsData<Capabilities[Key]> }[keyof Capabilities] ? true : false

type RuleDataIn<Capabilities> = Capabilities extends { readonly authorizer: infer EntryRule extends Rule }
    ? RuleData<EntryRule>
    : {
        [Key in keyof Capabilities as NeedsData<Capabilities[Key]> extends true ? Key : never]:
            RuleDataIn<Capabilities[Key]>
    }

/** What is still to bind of the part under a key: the implementation params, its part of the rule's data, and its params. */
type UnboundUnder<Unbound, Key, What> = Flat<
    & Pick<Unbound, Extract<keyof Unbound, 'implementationParams'>>
    & (Unbound extends { authorizerData: infer Data }
        ? Key extends keyof Data ? { authorizerData: Data[Key] } : NothingUnbound
        : NothingUnbound)
    & (What extends Implementing<infer SubMark> ? ParamsNeeded<ImplementedParams<Implementing<SubMark>>> : NothingUnbound)
>

/** The keys of a group, and none of an entry or a submitter. */
type GroupKeyOf<What> = What extends Implementing<unknown> | SubmitterWhat<unknown, unknown>
    ? never
    : keyof What & string

function dataOf({ of, form, at, params, implementationParams, authorizerData }: BoundData): BoundData {
    return { of, form, at, params, implementationParams, authorizerData }
}

/** Rule data bound below the top, wrapped in the keys that lead there, so it is found by the same walk as the rest. */
function rootedAt(at: readonly string[], data: unknown): unknown {
    return at.reduceRight<unknown>((inner, key) => ({ [key]: inner }), data)
}
