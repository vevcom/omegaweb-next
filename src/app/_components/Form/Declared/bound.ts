import type {
    Bound,
    BoundData,
    Carrying,
    Flat,
    ImplementedParams,
    Invariant,
    NothingUnbound,
    ParamsNeeded,
    StillToBind,
    SubmitterWhat,
} from '@/hooks/boundCapability'
import type { Rule, RuleData } from '@/services/serviceContract'

declare const formOfEntry: unique symbol

/**
 * A submitter made from a capability, as `Submitter.fromCapability` gives it, with what it is and what it still needs
 * bound.
 */
export type CapabilitySubmitter<What, Unbound> = SubmitterData & Carrying<Invariant<What>, Invariant<Unbound>>

/**
 * A submitter made from an entry of a sub-contract, as `Submitter.fromContract` gives it: the form's parts, each given
 * the capability where it is mounted, which `Submitter.setCapability` gives an owner's capability of the entry.
 */
export type ContractSubmitter<Implementation, What> = {
    readonly Mount: unknown,
    readonly Editable: unknown,
    readonly Allowed: unknown,
    readonly [formOfEntry]?: Invariant<[Implementation, What]>,
}

/**
 * A submitter that `Form.Form` mounts: bound, or one made from a capability with nothing bound, of which `Side` is what
 * the tag takes beside it, and `Unbound` what is still to bind.
 */
export type Mountable<Side, Implementation, Unbound> =
    | Bound<SubmitterWhat<Side, Implementation>, Unbound>
    | CapabilitySubmitter<SubmitterWhat<Side, Implementation>, Unbound>

/** A submitter of any form, bound or not, whose authorizer data is bound, of which only a gate is rendered. */
export type Gated = (BoundData | SubmitterData) & Carrying<
    (value: never) => SubmitterWhat<unknown, unknown>,
    (value: never) => { readonly [key: string]: unknown, readonly authorizerData?: never }
>

/** Refuses a submitter with something still to bind, and names what. */
export type NothingLeftToBind<Unbound> = [keyof Unbound] extends [never]
    ? unknown
    : StillToBind<keyof Unbound, 'Submitter.bind'>

/**
 * A gate decides only the authorizer, so it takes a submitter whose authorizer data is bound, with or without its
 * params.
 */
export type AuthorizerDataBound<Unbound> = 'authorizerData' extends keyof Unbound
    ? StillToBind<'authorizerData', 'Submitter.bind'>
    : unknown

/**
 * A form of an entry of a sub-contract with its capability set, an owner's client capability of the entry, and its
 * params still to bind.
 */
export type WithCapability<Form> = Form extends ContractSubmitter<infer Implementation, infer What>
    ? Bound<What, ParamsNeeded<ImplementedParams<Implementation>>>
    : never

/** What a plain capability needs bound: its params, implementation params and authorizer data, each when it takes them. */
export type CapabilityNeeds<Params, EntryRule extends Rule, ImplementationParams> = Flat<
    & ParamsNeeded<Params>
    & ([ImplementationParams] extends [never] ? NothingUnbound : { implementationParams: ImplementationParams })
    & ([EntryRule['missingData']] extends [never] ? NothingUnbound : { authorizerData: RuleData<EntryRule> })
>

/** What a submitter made from a capability holds at run time: its form's parts and its capability. */
export type SubmitterData = { readonly form: unknown, readonly capability: unknown }
