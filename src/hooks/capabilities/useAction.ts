import { bindParams, useAuthorizerDecided } from './decidedCapability'
import { walked } from '@/lib/capabilities/bound'
import { errorMessagesOf } from '@/lib/fields/issueMessage'
import { useSession } from '@/auth/session/useSession'
import { createActionError } from '@/services/actionError'
import { parseData } from '@/services/parseData'
import { useCallback, useEffect, useRef } from 'react'
import type { CallableCapability, DataInput, ParamsInput } from './decidedCapability'
import type {
    Bound,
    CallableEntry,
    EntryData,
    EntryParams,
    EntryResult,
    OwnerValues,
    ParamsNeeded,
} from '@/lib/capabilities/bound'
import type { ActionReturn } from '@/services/actionTypes'
import type { AnyEntryAuthorizer, RetryGuarded } from '@/services/serviceContract'
import type { AuthFailureStatus } from '@/auth/authorizer/AuthResult'

/**
 * Calls the action of a capability from what is no submit: something dragged, something scanned,
 * a read on a timer. A submit goes through a submitter, also one with no fields. The authorizer of the
 * capability is decided for the user signed in, as a submitter decides it, and `run` sends nothing
 * while they may not, which they may not while the session loads, and answers as the server would
 * refuse: `UNAUTHENTICATED` for no one signed in and `UNAUTHORIZED` otherwise. `sessionLoading`
 * tells the refusal of a session still loading from one that stands. `run` is given the params and
 * the data of one call, checks the data with the capability's schema as a form does, and gives
 * what the action gave. It is the same function until whether they may changes. A client capability
 * of one entry is given stepped down to with `ClientCapabilities.under` and bound with
 * `ClientCapabilities.bind`, with everything but its params, and nothing beside it. It is refused for
 * an entry that has no action, or that the prop it came through does not name as called.
 */
export default function useAction<What, Actions>(
    capability:
        & Bound<What, ParamsNeeded<EntryParams<What>>, Actions>
        & CallableEntry<What, Actions>
        & UnguardedEntry<Actions>,
): ActionState<EntryParams<What>, EntryData<What>, EntryResult<What>> {
    const opened = walked<Opened<EntryParams<What>, EntryData<What>, EntryResult<What>>>(capability, { withForm: false })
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
        (runInput: RunInput<EntryParams<What>, EntryData<What>>) => (
            send(opened.capability, refusal, implementationParams.current, runInput)
        ),
        [opened.capability, refusal],
    )
    return { authorized, sessionLoading, run }
}

export type ActionState<Params, Data, Result> = {
    readonly authorized: boolean,
    readonly sessionLoading: boolean,
    readonly run: (input: RunInput<Params, Data>) => Promise<ActionReturn<Result>>,
}

/** The capability found where the bound value stands, with the values bound for it. */
type Opened<Params, Data, Result> = {
    capability: CallableCapability<Params, Data, AnyEntryAuthorizer, unknown, Result>,
    owner: OwnerValues,
}

/** A guarded act is a submit, which sends the key of its act, and `run` sends none. */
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
    if (!parsed.success) return createActionError('BAD DATA', errorMessagesOf(parsed.error))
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
