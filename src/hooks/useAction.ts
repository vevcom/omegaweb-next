import useAuthorizer from './useAuthorizer'
import { bindParams } from './useCapability'
import { useSession } from '@/auth/session/useSession'
import { createActionError } from '@/services/actionError'
import { parseData } from '@/services/parseData'
import { useCallback } from 'react'
import type { AuthorizerDataInput, CallableCapability, DataInput, ParamsInput } from './useCapability'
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
 * what the action gave. It is the same function until whether they may changes. A capability of
 * an owner's implementation of a sub-operation is not taken.
 */
export default function useAction<Params = never, Data = never, EntryRule extends Rule = Rule, Result = unknown>(
    capability: CallableCapability<Params, Data, EntryRule, never, Result>,
    input: AuthorizerDataInput<EntryRule>,
): ActionState<Params, Data, Result> {
    const given: { authorizerData?: RuleData<EntryRule> } = input
    const { loading: sessionLoading } = useSession()
    const decided = useAuthorizer({ authorizer: capability.authorizer.data(given.authorizerData ?? {}) })
    const { authorized } = decided
    const refusal = authorized ? null : decided.failureStatus
    const run = useCallback(
        (runInput: RunInput<Params, Data>) => send(capability, refusal, runInput),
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

async function send<Params, Data, EntryRule extends Rule, Result>(
    capability: CallableCapability<Params, Data, EntryRule, never, Result>,
    refusal: AuthFailureStatus | null,
    runInput: RunInput<Params, Data>,
): Promise<ActionReturn<Result>> {
    if (refusal) return createActionError(refusal)
    const { params, data }: { params?: Params, data?: Data } = runInput
    const bound = bindParams(capability, params, undefined)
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
