import type {
    Bound,
    Carrying,
    Flat,
    ImplementedParams,
    Invariant,
    NothingUnbound,
    ParamsNeeded,
} from '@/lib/capabilities/boundTypes'
import type { AnyEntryAuthorizer, EntryAuthorizerData } from '@/services/serviceContract'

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
 * A form of an entry of a sub-contract with its capability set, an owner's client capability of the entry, and its
 * params still to bind.
 */
export type WithCapability<Form> = Form extends ContractSubmitter<infer Implementation, infer What>
    ? Bound<What, ParamsNeeded<ImplementedParams<Implementation>>>
    : never

/** What a plain capability needs bound: its params, implementation params and authorizer data, each when it takes them. */
export type CapabilityNeeds<Params, EntryAuthorizer extends AnyEntryAuthorizer, ImplementationParams> = Flat<
    & ParamsNeeded<Params>
    & ([ImplementationParams] extends [never] ? NothingUnbound : { implementationParams: ImplementationParams })
    & ([EntryAuthorizer['missingData']] extends [never]
        ? NothingUnbound
        : { authorizerData: EntryAuthorizerData<EntryAuthorizer> })
>

/** What a submitter made from a capability holds at run time: its form's parts and its capability. */
export type SubmitterData = { readonly form: unknown, readonly capability: unknown }
