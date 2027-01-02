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

export type WithCapability<Form> = Form extends ContractSubmitter<infer Implementation, infer What>
    ? Bound<What, ParamsNeeded<ImplementedParams<Implementation>>>
    : never

export type CapabilityNeeds<Params, EntryAuthorizer extends AnyEntryAuthorizer, ImplementationParams> = Flat<
    & ParamsNeeded<Params>
    & ([ImplementationParams] extends [never] ? NothingUnbound : { implementationParams: ImplementationParams })
    & ([EntryAuthorizer['missingData']] extends [never]
        ? NothingUnbound
        : { authorizerData: EntryAuthorizerData<EntryAuthorizer> })
>
