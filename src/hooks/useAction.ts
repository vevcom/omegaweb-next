import useAuthorizer from './useAuthorizer'
import { bindParams } from './useCapability'
import { useSession } from '@/auth/session/useSession'
import { ruleOfRequest } from '@/auth/authorizer/capabilities'
import { createActionError } from '@/services/actionError'
import { parseData } from '@/services/parseData'
import { useCallback, useEffect, useRef } from 'react'
import type {
    AuthorizerDataInput,
    CallableCapability,
    DataInput,
    ImplementationParamsInput,
    ParamsInput,
} from './useCapability'
import type { ActionReturn } from '@/services/actionTypes'
import type { Rule, RuleData } from '@/services/serviceContract'
import type { AuthFailureStatus } from '@/auth/authorizer/AuthResult'

/**
 * Calls the action of a capability from what is no submit: something dragged, something scanned,
 * a read on a timer. A submit goes through a submitter, also one with no fields. The rule of the
 * capability is decided for the user signed in, as a submitter decides it, and `run` sends nothing
 * while they may not, which they may not while the session loads, and answers as the server would
 * refuse: `UNAUTHENTICATED` for no one signed in and `UNAUTHORIZED` otherwise. `sessionLoading`
 * tells the refusal of a session still loading from one that stands. `run` is given the params and
 * the data of one call, checks the data with the capability's schema as a form does, and gives
 * what the action gave. It is the same function until whether they may changes. The capability
 * of an owner's implementation of a sub-operation is given the implementation params once, as an
 * owner's submitter is, and a sub-service's factory reads through it so.
 */
export default function useAction<
    Params = never,
    Data = never,
    EntryRule extends Rule = Rule,
    Result = unknown,
    ImplementationParams = never,
>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    input: ImplementationParamsInput<ImplementationParams> & AuthorizerDataInput<EntryRule>,
): ActionState<Params, Data, Result> {
    const given: { implementationParams?: ImplementationParams, authorizerData?: RuleData<EntryRule> } = input
    const { loading: sessionLoading } = useSession()
    const decided = useAuthorizer({
        authorizer: ruleOfRequest({ capability, authorizerData: given.authorizerData }),
    })
    const { authorized } = decided
    const refusal = authorized ? null : decided.failureStatus
    // Read when it runs, so that implementation params given anew at each render keep `run` the same.
    const implementationParams = useRef(given.implementationParams)
    useEffect(() => {
        implementationParams.current = given.implementationParams
    })
    const run = useCallback(
        (runInput: RunInput<Params, Data>) => send(capability, refusal, implementationParams.current, runInput),
        [capability, refusal],
    )
    return { authorized, sessionLoading, run }
}

export type ActionState<Params, Data, Result> = {
    readonly authorized: boolean,
    readonly sessionLoading: boolean,
    readonly run: (input: RunInput<Params, Data>) => Promise<ActionReturn<Result>>,
}

/** `params` and `data` are given exactly when the capability takes them. */
type RunInput<Params, Data> = ParamsInput<Params> & DataInput<Data>

async function send<Params, Data, EntryRule extends Rule, Result, ImplementationParams>(
    capability: CallableCapability<Params, Data, EntryRule, ImplementationParams, Result>,
    refusal: AuthFailureStatus | null,
    implementationParams: ImplementationParams | undefined,
    runInput: RunInput<Params, Data>,
): Promise<ActionReturn<Result>> {
    if (refusal) return createActionError(refusal)
    const { params, data }: { params?: Params, data?: Data } = runInput
    const bound = bindParams(capability, params, implementationParams)
    if (bound.data === undefined) return attempt(bound.action)
    const parsed = parseData(bound.data, data)
    if (!parsed.success) return createActionError('BAD DATA', parsed.error.issues)
    if (data === undefined) throw new Error('A capability that takes data was run without it.')
    const { action } = bound
    return attempt(() => action({ data }))
}

async function attempt<Result>(call: () => Promise<ActionReturn<Result>>): Promise<ActionReturn<Result>> {
    try {
        return await call()
    } catch {
        return createActionError('UNKNOWN ERROR')
    }
}
