import { bindParams } from './decidedCapability'
import { createActionError } from '@/services/actionError'
import type { CallableCapability, InputSchema } from './decidedCapability'
import type { ActionReturn } from '@/services/actionTypes'
import type { AnyEntryAuthorizer } from '@/services/serviceContract'
import type { RetryKeys } from '@/lib/retryKey/retryKeys'

/**
 * How values reach the server: the schema they are checked with, and the call that sends them. Every failure is an
 * answer, also of a request that is cut off or a retry key that cannot be made.
 */
export type Call<Data, Result = unknown> = {
    readonly data: InputSchema<Data>,
    /** The key of the act is sent when it is given and the entry is guarded against retries. */
    readonly send: (data: Data, act?: RetryKeys) => Promise<ActionReturn<Result>>,
} | {
    readonly data: undefined,
    readonly send: () => Promise<ActionReturn<Result>>,
}

/** The call of a capability with its params and implementation params bound. Throws without those it takes. */
export function callOf<Params, Data, EntryAuthorizer extends AnyEntryAuthorizer, ImplementationParams, Result>(
    capability: CallableCapability<Params, Data, EntryAuthorizer, ImplementationParams, Result>,
    { params, implementationParams }: { params?: Params, implementationParams?: ImplementationParams },
): Call<Data, Result> {
    const bound = bindParams(capability, params, implementationParams)
    if (bound.data === undefined) {
        const { action } = bound
        return { data: undefined, send: () => answerOf(() => action()) }
    }
    const { data: dataSchema, action, retryGuard } = bound
    return {
        data: dataSchema,
        send: (data, act) => answerOf(() => action(
            retryGuard && act ? { data, retryKey: act.keyFor(data) } : { data }
        )),
    }
}

async function answerOf<Result>(call: () => Promise<ActionReturn<Result>>): Promise<ActionReturn<Result>> {
    try {
        return await call()
    } catch {
        return createActionError('UNKNOWN ERROR')
    }
}
