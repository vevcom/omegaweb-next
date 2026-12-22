import { bindParams, useAuthorizerDecided } from './useCapability'
import { isBound, walked } from '@/lib/capabilities/bound'
import { useSession } from '@/auth/session/useSession'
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
import type {
    Bound,
    BoundData,
    CallableEntry,
    ImplementedData,
    ImplementedParams,
    ImplementedResult,
    ParamsNeeded,
} from '@/lib/capabilities/bound'
import type { ActionReturn } from '@/services/actionTypes'
import type {
    AnyEntryAuthorizer,
    EntryAuthorizerData,
    Implementing,
    ImplementingNothing,
    RetryGuarded,
} from '@/services/serviceContract'
import type { AuthFailureStatus } from '@/auth/authorizer/AuthResult'

/**
 * Calls the action of a capability from what is no submit: something dragged, something scanned,
 * a read on a timer. A submit goes through a submitter, also one with no fields. The authorizer of the
 * capability is decided for the user signed in, as a submitter decides it, and `run` sends nothing
 * while they may not, which they may not while the session loads, and answers as the server would
 * refuse: `UNAUTHENTICATED` for no one signed in and `UNAUTHORIZED` otherwise. `sessionLoading`
 * tells the refusal of a session still loading from one that stands. `run` is given the params and
 * the data of one call, checks the data with the capability's schema as a form does, and gives
 * what the action gave. It is the same function until whether they may changes. A plain capability
 * is given its authorizer data beside it. An owner's client capability of an entry of a sub-contract
 * is given bound, by `ClientCapabilities.under` and `ClientCapabilities.bind`, with the owner's
 * values and its authorizer data, and nothing beside it: `run` then takes the params and data of the
 * entry it implements. It is refused for an entry that has no action, or that the prop it came
 * through does not name as called.
 */
export default function useAction<Implementation extends Implementing<unknown>, Actions = unknown>(
    capability:
        & Bound<Implementation, ParamsNeeded<ImplementedParams<Implementation>>, Actions>
        & CallableEntry<Implementation, Actions>
        & UnguardedEntry<Actions>,
): ActionState<ImplementedParams<Implementation>, ImplementedData<Implementation>, ImplementedResult<Implementation>>
export default function useAction<
    Params = never,
    Data = never,
    EntryAuthorizer extends AnyEntryAuthorizer = AnyEntryAuthorizer,
    Result = unknown,
    ImplementationParams = never,
>(
    capability:
        & CallableCapability<Params, Data, EntryAuthorizer, ImplementationParams, Result>
        & ImplementingNothing
        & Unguarded,
    input: ImplementationParamsInput<ImplementationParams> & AuthorizerDataInput<EntryAuthorizer>,
): ActionState<Params, Data, Result>
// The return is widened by what the first overload gives once its type is erased, as the compiler compares the two.
export default function useAction<Params, Data, EntryAuthorizer extends AnyEntryAuthorizer, Result, ImplementationParams>(
    capability: CallableCapability<Params, Data, EntryAuthorizer, ImplementationParams, Result> | BoundData,
    input?: Given<EntryAuthorizer, ImplementationParams>,
): ActionState<Params, Data, Result> | ActionState<never, never, never> {
    const opened = isBound(capability)
        ? walked<Opened<Params, Data, EntryAuthorizer, Result, ImplementationParams>>(capability, { withForm: false })
        : { capability, owner: input ?? {} }
    const { loading: sessionLoading } = useSession()
    const decided = useAuthorizerDecided(opened.capability, opened.owner.authorizerData)
    const { authorized } = decided
    const refusal = authorized ? null : decided.failureStatus
    // Read when it runs, so that implementation params given anew at each render keep `run` the same.
    const implementationParams = useRef(opened.owner.implementationParams)
    useEffect(() => {
        implementationParams.current = opened.owner.implementationParams
    })
    const run = useCallback(
        (runInput: RunInput<Params, Data>) => send(opened.capability, refusal, implementationParams.current, runInput),
        [opened.capability, refusal],
    )
    return { authorized, sessionLoading, run }
}

export type ActionState<Params, Data, Result> = {
    readonly authorized: boolean,
    readonly sessionLoading: boolean,
    readonly run: (input: RunInput<Params, Data>) => Promise<ActionReturn<Result>>,
}

/** What the owner gives a capability: its implementation params, and the data its authorizer still needs. */
type Given<EntryAuthorizer extends AnyEntryAuthorizer, ImplementationParams> = {
    implementationParams?: ImplementationParams,
    authorizerData?: EntryAuthorizerData<EntryAuthorizer>,
}

/** A capability with what its owner gave, as it was given or found where a bound value stands. */
type Opened<Params, Data, EntryAuthorizer extends AnyEntryAuthorizer, Result, ImplementationParams> = {
    capability: CallableCapability<Params, Data, EntryAuthorizer, ImplementationParams, Result>,
    owner: Given<EntryAuthorizer, ImplementationParams>,
}

/** A guarded act is a submit, which sends the key of its act, and `run` sends none. */
type Unguarded = { readonly retryGuard?: undefined }

type UnguardedEntry<Actions> = [Actions] extends [RetryGuarded] ? GuardedIsNoUseAction : unknown

type GuardedIsNoUseAction =
    'Guarded against retries: a submit, a declared form or a call by hand with retryKeys(), and no useAction'

/** `params` and `data` are given exactly when the capability takes them. */
type RunInput<Params, Data> = ParamsInput<Params> & DataInput<Data>

async function send<Params, Data, EntryAuthorizer extends AnyEntryAuthorizer, Result, ImplementationParams>(
    capability: CallableCapability<Params, Data, EntryAuthorizer, ImplementationParams, Result>,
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
