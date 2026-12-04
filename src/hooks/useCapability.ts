import useAuthorizer from './useAuthorizer'
import { ruleOfRequest } from '@/auth/authorizer/capabilities'
import type { ActionReturn } from '@/services/actionTypes'
import type { AnySubContractEntry, ImplementationOf, ResultOf, Rule, RuleData } from '@/services/serviceContract'
import type { z } from 'zod'

/**
 * Decides a declared capability for the user who is signed in: whether they may, by the rule of
 * the capability, and its action with the params bound. While the session loads they may not.
 */
export default function useCapability<
    Params = never,
    Data = never,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
    Result = unknown,
>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    input: CapabilityInput<Params, EntryRule, ImplementationParams>,
): DecidedCapability<Data, Result> {
    const given: {
        params?: Params,
        implementationParams?: ImplementationParams,
        authorizerData?: RuleData<EntryRule>,
    } = input
    return useSubmission(capability, given).decide(given.params)
}

/**
 * What a form submits with, given what an owner gives: the capability's rule decided with its data,
 * and its action with the implementation params bound, which takes the params the form is given.
 */
export function useSubmission<Params, Data, EntryRule extends Rule, ImplementationParams, Result = unknown>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    given: { implementationParams?: ImplementationParams, authorizerData?: RuleData<EntryRule> },
): Submission<Params, Data, Result> {
    const verdict = useVerdict(capability, given.authorizerData)
    return { verdict, decide: params => ({ ...verdict, ...bindParams(capability, params, given.implementationParams) }) }
}

/** The capability's rule decided with its data for the user who is signed in. */
export function useVerdict<EntryRule extends Rule>(
    capability: { readonly authorizer: EntryRule },
    authorizerData: RuleData<EntryRule> | undefined,
): Verdict {
    const { authorized } = useAuthorizer({ authorizer: ruleOfRequest({ capability, authorizerData }) })
    return { authorized }
}

/** What a form submits with: the verdict of the rule, and the action bound to the params the form is given. */
export type Submission<Params, Data, Result = unknown> = {
    verdict: Verdict,
    decide: (params: Params | undefined) => DecidedCapability<Data, Result>,
}

/** Whether the rule of a capability passes for the session. */
export type Verdict = { readonly authorized: boolean }

/**
 * A declared capability that has an action, in each of the shapes an action takes, with what the
 * action gives. An owner's implementation of a sub-operation takes its implementation params first.
 */
export type CallableCapability<Params, Data, EntryRule extends Rule, ImplementationParams = never, Result = unknown> =
    & { readonly authorizer: EntryRule }
    & (
        | TakingImplementationParams<Params, Data, ImplementationParams, Result>
        | TakingImplementationParamsAndParams<Params, ImplementationParams, Result>
        | TakingParamsAndData<Params, Data, Result>
        | TakingParams<Params, Result>
        | TakingData<Data, Result>
    )

/**
 * The capability of an owner's entry that implements this entry of a sub-contract, with or
 * without implementation params of its own. Its params, data and what its action gives are the
 * sub-entry's, and its rule and implementation params the owner's. A capability of any other
 * entry is refused, also one whose schemas are the same.
 */
export type ImplementedCapability<
    SubEntry extends AnySubContractEntry,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
> =
    & { readonly authorizer: EntryRule }
    & ShapeOfSubEntry<SubEntry['params'], SubEntry['data'], ImplementationParams, ResultOf<SubEntry>>
    & ImplementationOf<SubEntry>

/**
 * The capabilities of an owner's implementation of a whole sub-contract, as `defineCapabilities`
 * gives them on the owner's key, and those of a sub-contract it holds as a group the same way. Each
 * is refused unless it implements the entry of its own key, and those of `Called`, which the
 * sub-service's UI submits with, have an action. `Called` names keys at any depth.
 */
export type ImplementedCapabilities<
    SubContractType,
    Called extends EntryKeyOf<SubContractType>,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
> = {
    readonly [Key in GroupKeyOf<SubContractType>]: SubContractType[Key] extends AnySubContractEntry
        ? Key extends Called
            ? ImplementedCapability<SubContractType[Key], EntryRule, ImplementationParams>
            : { readonly authorizer: EntryRule } & ImplementationOf<SubContractType[Key]>
        : ImplementedCapabilities<
            SubContractType[Key],
            Called & EntryKeyOf<SubContractType[Key]>,
            EntryRule,
            ImplementationParams
        >
}

/**
 * `params` and `implementationParams` are refused for a capability that takes none, and
 * `authorizerData` for a rule that needs none.
 */
export type CapabilityInput<Params, EntryRule extends Rule, ImplementationParams = never> =
    & ParamsInput<Params>
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>

export type ParamsInput<Params> = InputPart<'params', Params, [Params] extends [never] ? true : false>

export type DataInput<Data> = InputPart<'data', Data, [Data] extends [never] ? true : false>

export type ImplementationParamsInput<ImplementationParams> =
    InputPart<'implementationParams', ImplementationParams, [ImplementationParams] extends [never] ? true : false>

export type AuthorizerDataInput<EntryRule extends Rule> =
    InputPart<'authorizerData', RuleData<EntryRule>, [keyof RuleData<EntryRule>] extends [never] ? true : false>

export type DecidedCapability<Data, Result = unknown> = Verdict & BoundAction<Data, Result>

type BoundAction<Data, Result> =
    | { readonly data: InputSchema<Data>, readonly action: (data: { data: Data }) => Returned<Result> }
    | { readonly data: undefined, readonly action: () => Returned<Result> }

type TakingImplementationParams<Params, Data, ImplementationParams, Result = unknown> = {
    readonly implementationParams: InputSchema<ImplementationParams>,
    readonly params: InputSchema<Params>,
    readonly data: InputSchema<Data>,
    readonly action: (
        implementationParams: { implementationParams: ImplementationParams },
        params: { params: Params },
        data: { data: Data },
    ) => Returned<Result>,
}

type TakingImplementationParamsAndParams<Params, ImplementationParams, Result = unknown> = {
    readonly implementationParams: InputSchema<ImplementationParams>,
    readonly params: InputSchema<Params>,
    readonly data: undefined,
    readonly action: (
        implementationParams: { implementationParams: ImplementationParams },
        params: { params: Params },
    ) => Returned<Result>,
}

type TakingParamsAndData<Params, Data, Result = unknown> = {
    readonly implementationParams: undefined,
    readonly params: InputSchema<Params>,
    readonly data: InputSchema<Data>,
    readonly action: (params: { params: Params }, data: { data: Data }) => Returned<Result>,
}

type TakingParams<Params, Result = unknown> = {
    readonly implementationParams: undefined,
    readonly params: InputSchema<Params>,
    readonly data: undefined,
    readonly action: (params: { params: Params }) => Returned<Result>,
}

type TakingData<Data, Result = unknown> =
    & BoundAction<Data, Result>
    & { readonly implementationParams: undefined, readonly params: undefined }

/** A conditional type on the sub-entry alone, which is known where the rule and implementation params are not. */
type ShapeOfSubEntry<ParamsSchema, DataSchema, ImplementationParams, Result> =
    ParamsSchema extends z.ZodTypeAny
        ? DataSchema extends z.ZodTypeAny
            ? | TakingImplementationParams<z.input<ParamsSchema>, z.input<DataSchema>, ImplementationParams, Result>
              | TakingParamsAndData<z.input<ParamsSchema>, z.input<DataSchema>, Result>
            : | TakingImplementationParamsAndParams<z.input<ParamsSchema>, ImplementationParams, Result>
              | TakingParams<z.input<ParamsSchema>, Result>
        : TakingData<DataSchema extends z.ZodTypeAny ? z.input<DataSchema> : never, Result>

type InputSchema<Input> = z.ZodType<unknown, z.ZodTypeDef, Input>

/** The keys of a sub-contract's entries, and of the entries of every sub-contract it holds. */
type EntryKeyOf<SubContractType> = {
    [Key in GroupKeyOf<SubContractType>]: SubContractType[Key] extends AnySubContractEntry
        ? Key
        : EntryKeyOf<SubContractType[Key]>
}[GroupKeyOf<SubContractType>]

/** The keys of a sub-contract's entries and of the sub-contracts it holds, and not its `implement`. */
type GroupKeyOf<SubContractType> = Exclude<keyof SubContractType, 'implement'>

/**
 * A key that is given its value, or that may only be left out when there is none. It is two mapped types and not
 * a conditional one, since a component whose props hold a conditional type cannot be rendered with its props
 * spread where they are still generic, as a factory of forms renders a submitter.
 */
export type InputPart<Key extends string, Value, None extends boolean> =
    & { [Part in Key as None extends true ? never : Part]: Value }
    & { [Part in Key as None extends true ? Part : never]?: undefined }

type Returned<Result> = Promise<ActionReturn<Result>>

export function bindParams<Params, Data, EntryRule extends Rule, ImplementationParams, Result>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    params: Params | undefined,
    implementationParams: ImplementationParams | undefined,
): BoundAction<Data, Result> {
    if (capability.params === undefined) return capability
    if (params === undefined) throw new Error('A capability that takes params was decided without them.')

    if (capability.implementationParams !== undefined) {
        if (implementationParams === undefined) {
            throw new Error('A capability that takes implementation params was decided without them.')
        }
        if (capability.data === undefined) {
            const { action } = capability
            return { data: undefined, action: () => action({ implementationParams }, { params }) }
        }
        const { data: dataSchema, action } = capability
        return { data: dataSchema, action: data => action({ implementationParams }, { params }, data) }
    }
    if (capability.data === undefined) {
        const { action } = capability
        return { data: undefined, action: () => action({ params }) }
    }
    const { data: dataSchema, action } = capability
    return { data: dataSchema, action: data => action({ params }, data) }
}
