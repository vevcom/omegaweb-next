import { useSession } from '@/auth/session/useSession'
import { AuthResult } from '@/auth/authorizer/AuthResult'
import { Session, type UserGuaranteeOption } from '@/auth/session/Session'
import { ruleOfRequest } from '@/auth/authorizer/capabilities'
import type { ActionReturn } from '@/services/actionTypes'
import type { Rule, RuleData } from '@/services/serviceContract'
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
    const { authorized } = useRuleDecided(capability, authorizerData)
    return { authorized }
}

/** The same, with the status a refusal stands on. While the session loads it is refused. */
export function useRuleDecided<EntryRule extends Rule>(
    capability: { readonly authorizer: EntryRule },
    authorizerData: RuleData<EntryRule> | null | undefined,
): AuthResult<UserGuaranteeOption, boolean, object | undefined> {
    const session = useSession()
    if (session.loading) return new AuthResult(Session.empty(), false, undefined)
    return ruleOfRequest({ capability, authorizerData }).auth(session.session)
}

/** What a form submits with: the verdict of the rule, and the action bound to the params the form is given. */
type Submission<Params, Data, Result = unknown> = {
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
 * `params` and `implementationParams` are refused for a capability that takes none, and
 * `authorizerData` for a rule that needs none.
 */
type CapabilityInput<Params, EntryRule extends Rule, ImplementationParams = never> =
    & ParamsInput<Params>
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>

export type ParamsInput<Params> = InputPart<'params', Params, [Params] extends [never] ? true : false>

export type DataInput<Data> = InputPart<'data', Data, [Data] extends [never] ? true : false>

export type ImplementationParamsInput<ImplementationParams> =
    InputPart<'implementationParams', ImplementationParams, [ImplementationParams] extends [never] ? true : false>

export type AuthorizerDataInput<EntryRule extends Rule> =
    InputPart<'authorizerData', RuleData<EntryRule>, [keyof RuleData<EntryRule>] extends [never] ? true : false>

export type DecidedCapability<Data, Result = unknown> = Verdict & BoundAction<Data, Result> & Guard

type BoundAction<Data, Result> =
    | { readonly data: InputSchema<Data>, readonly action: (data: DataSent<Data>) => Returned<Result> }
    | { readonly data: undefined, readonly action: () => Returned<Result> }

/**
 * Whether the capability's operation runs an act once for each key it is sent with. Read off the capability and not
 * typed on it, since a part more on `CallableCapability` loses the rows' type of every paging context made from one.
 */
type Guard = { readonly retryGuard?: true }

type DataSent<Data> = { data: Data, retryKey?: string }

type TakingImplementationParams<Params, Data, ImplementationParams, Result = unknown> = {
    readonly implementationParams: InputSchema<ImplementationParams>,
    readonly params: InputSchema<Params>,
    readonly data: InputSchema<Data>,
    readonly action: (
        implementationParams: { implementationParams: ImplementationParams },
        params: { params: Params },
        data: DataSent<Data>,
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
    readonly action: (params: { params: Params }, data: DataSent<Data>) => Returned<Result>,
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

type InputSchema<Input> = z.ZodType<unknown, z.ZodTypeDef, Input>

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
): BoundAction<Data, Result> & Guard {
    if (capability.params === undefined) return capability
    if (params === undefined) throw new Error('A capability that takes params was decided without them.')
    const retryGuard = 'retryGuard' in capability && capability.retryGuard === true ? true : undefined

    if (capability.implementationParams !== undefined) {
        if (implementationParams === undefined) {
            throw new Error('A capability that takes implementation params was decided without them.')
        }
        if (capability.data === undefined) {
            const { action } = capability
            return { data: undefined, action: () => action({ implementationParams }, { params }) }
        }
        const { data: dataSchema, action } = capability
        return { data: dataSchema, action: data => action({ implementationParams }, { params }, data), retryGuard }
    }
    if (capability.data === undefined) {
        const { action } = capability
        return { data: undefined, action: () => action({ params }) }
    }
    const { data: dataSchema, action } = capability
    return { data: dataSchema, action: data => action({ params }, data), retryGuard }
}
