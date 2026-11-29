import useAuthorizer from './useAuthorizer'
import type { ActionReturn } from '@/services/actionTypes'
import type { AnySubContractEntry, ImplementationOf, Rule, RuleData } from '@/services/serviceContract'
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
>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams>,
    input: CapabilityInput<Params, EntryRule, ImplementationParams>,
): DecidedCapability<Data> {
    const given: {
        params?: Params,
        implementationParams?: ImplementationParams,
        authorizerData?: RuleData<EntryRule>,
    } = input
    return useSubmission(capability, given)(given.params)
}

/**
 * What a form submits with, given what an owner gives: the capability's rule decided with its data,
 * and its action with the implementation params bound, which takes the params the form is given.
 */
export function useSubmission<Params, Data, EntryRule extends Rule, ImplementationParams>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams>,
    given: { implementationParams?: ImplementationParams, authorizerData?: RuleData<EntryRule> },
): (params: Params | undefined) => DecidedCapability<Data> {
    const { authorized } = useAuthorizer({ authorizer: capability.authorizer.data(given.authorizerData ?? {}) })
    return params => ({ authorized, ...bindParams(capability, params, given.implementationParams) })
}

/**
 * A declared capability that has an action, in each of the shapes an action takes. An owner's
 * implementation of a sub-operation takes its implementation params first.
 */
export type CallableCapability<Params, Data, EntryRule extends Rule, ImplementationParams = never> =
    & { readonly authorizer: EntryRule }
    & (
        | TakingImplementationParams<Params, Data, ImplementationParams>
        | TakingImplementationParamsAndParams<Params, ImplementationParams>
        | TakingParamsAndData<Params, Data>
        | TakingParams<Params>
        | TakingData<Data>
    )

/**
 * The capability of an owner's entry that implements this entry of a sub-contract, with or
 * without implementation params of its own. Its params and data are the sub-entry's, and its
 * rule and implementation params the owner's. A capability of any other entry is refused, also
 * one whose schemas are the same.
 */
export type ImplementedCapability<
    SubEntry extends AnySubContractEntry,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
> =
    & { readonly authorizer: EntryRule }
    & ShapeOfSubEntry<SubEntry['params'], SubEntry['data'], ImplementationParams>
    & ImplementationOf<SubEntry>

/**
 * The capabilities of an owner's implementation of a whole sub-contract, as `defineCapabilities`
 * gives them on the owner's key. Each is refused unless it implements the entry of its own key, and
 * those of `Called`, which the sub-service's UI submits with, have an action.
 */
export type ImplementedCapabilities<
    SubContractType,
    Called extends EntryKeyOf<SubContractType>,
    EntryRule extends Rule = Rule,
    ImplementationParams = never,
> = {
    readonly [Key in EntryKeyOf<SubContractType>]: SubContractType[Key] extends AnySubContractEntry
        ? Key extends Called
            ? ImplementedCapability<SubContractType[Key], EntryRule, ImplementationParams>
            : { readonly authorizer: EntryRule } & ImplementationOf<SubContractType[Key]>
        : never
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

export type ImplementationParamsInput<ImplementationParams> =
    InputPart<'implementationParams', ImplementationParams, [ImplementationParams] extends [never] ? true : false>

export type AuthorizerDataInput<EntryRule extends Rule> =
    InputPart<'authorizerData', RuleData<EntryRule>, [keyof RuleData<EntryRule>] extends [never] ? true : false>

export type DecidedCapability<Data> = { readonly authorized: boolean } & BoundAction<Data>

type BoundAction<Data> =
    | { readonly data: InputSchema<Data>, readonly action: (data: { data: Data }) => Returned }
    | { readonly data: undefined, readonly action: () => Returned }

type TakingImplementationParams<Params, Data, ImplementationParams> = {
    readonly implementationParams: InputSchema<ImplementationParams>,
    readonly params: InputSchema<Params>,
    readonly data: InputSchema<Data>,
    readonly action: (
        implementationParams: { implementationParams: ImplementationParams },
        params: { params: Params },
        data: { data: Data },
    ) => Returned,
}

type TakingImplementationParamsAndParams<Params, ImplementationParams> = {
    readonly implementationParams: InputSchema<ImplementationParams>,
    readonly params: InputSchema<Params>,
    readonly data: undefined,
    readonly action: (
        implementationParams: { implementationParams: ImplementationParams },
        params: { params: Params },
    ) => Returned,
}

type TakingParamsAndData<Params, Data> = {
    readonly implementationParams: undefined,
    readonly params: InputSchema<Params>,
    readonly data: InputSchema<Data>,
    readonly action: (params: { params: Params }, data: { data: Data }) => Returned,
}

type TakingParams<Params> = {
    readonly implementationParams: undefined,
    readonly params: InputSchema<Params>,
    readonly data: undefined,
    readonly action: (params: { params: Params }) => Returned,
}

type TakingData<Data> = BoundAction<Data> & { readonly implementationParams: undefined, readonly params: undefined }

/** A conditional type on the sub-entry alone, which is known where the rule and implementation params are not. */
type ShapeOfSubEntry<ParamsSchema, DataSchema, ImplementationParams> =
    ParamsSchema extends z.ZodTypeAny
        ? DataSchema extends z.ZodTypeAny
            ? | TakingImplementationParams<z.input<ParamsSchema>, z.input<DataSchema>, ImplementationParams>
              | TakingParamsAndData<z.input<ParamsSchema>, z.input<DataSchema>>
            : | TakingImplementationParamsAndParams<z.input<ParamsSchema>, ImplementationParams>
              | TakingParams<z.input<ParamsSchema>>
        : TakingData<DataSchema extends z.ZodTypeAny ? z.input<DataSchema> : never>

type InputSchema<Input> = z.ZodType<unknown, z.ZodTypeDef, Input>

type EntryKeyOf<SubContractType> = {
    [Key in keyof SubContractType]: SubContractType[Key] extends AnySubContractEntry ? Key : never
}[keyof SubContractType]

/**
 * A key that is given its value, or that may only be left out when there is none. It is two mapped types and not
 * a conditional one, since a component whose props hold a conditional type cannot be rendered with its props
 * spread where they are still generic, as a factory of forms renders a submitter.
 */
type InputPart<Key extends string, Value, None extends boolean> =
    & { [Part in Key as None extends true ? never : Part]: Value }
    & { [Part in Key as None extends true ? Part : never]?: undefined }

type Returned = Promise<ActionReturn<unknown>>

function bindParams<Params, Data, EntryRule extends Rule, ImplementationParams>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams>,
    params: Params | undefined,
    implementationParams: ImplementationParams | undefined,
): BoundAction<Data> {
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
