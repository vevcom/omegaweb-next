import type {
    Bound,
    Flat,
    ImplementedParams,
    Invariant,
    NothingUnbound,
    ParamsNeeded,
} from '@/lib/capabilities/boundTypes'
import type { AnyEntryAuthorizer, EntryAuthorizerData } from '@/services/serviceContract'

declare const formOfEntry: unique symbol

/** The form of an entry of a sub-contract, which has no capability until `Submitter.setCapability` gives it an owner's. */
export type ContractSubmitter<Implementation, What> = {
    readonly Mount: unknown,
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
