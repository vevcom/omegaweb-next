import { checkValues } from './checkValues'
import { actionErrorMessages, createActionError } from '@/services/actionError'
import type { FormStore, FormValues } from './formStore'
import type { Call } from '@/hooks/capabilities/callOf'
import type { RetryKeys } from '@/lib/retryKey/retryKeys'
import type { ActionReturn } from '@/services/actionTypes'
import type { ErrorMessage } from '@/services/error'
import type { z } from 'zod'

export function sendingOf<Data extends Sent, Result, Sent extends FormValues = Data>({ store, call, retry, parts }: {
    store: FormStore,
    call: Call<Sent, Result>,
    retry: RetryKeys,
    parts: KeptParts | undefined,
}): (values: Data) => Promise<ActionReturn<Result>> {
    if (!parts) return values => call.send(values, retry)
    return values => sendInParts(store, parts, values, part => (
        parts.keptUntilSaved(part, () => sendPartAsAct(call, part, retry))
    ))
}

export async function saveItself<Data>(
    { call, refreshOnSuccess, refresh, retry }: {
        call: Call<Data>,
        refreshOnSuccess?: boolean,
        refresh: () => void,
        retry: RetryKeys,
    },
    values: FormValues,
): Promise<RefusedBecause> {
    const result = await call.send(takenBySchema<Data>(values), retry)
    if (!result.success) return actionErrorMessages(result)
    retry.succeeded()
    if (refreshOnSuccess) refresh()
    return []
}

type RefusedBecause = ErrorMessage[]

/** What `makeForm` reads of `InParts`, whatever its list holds, which only the declaration's type follows. */
export type AnyInParts = { name: string, partsOf(list: unknown[]): unknown[][] }

export type KeptParts = ReturnType<typeof keepingPart>

/**
 * The parts of a form, of which one that was sent and is not known to be saved stays as it was while the list begins with
 * it. So a part whose answer was lost is sent again as the same act, also when more was added to the list since.
 */
export function keepingPart({ name, partsOf }: AnyInParts) {
    let kept: unknown[] = []
    return {
        name,
        partsOf: (list: unknown[]) => (kept.length > 0 && kept.every((item, index) => item === list[index])
            ? [kept, ...partsOf(list.slice(kept.length))]
            : partsOf(list)),
        async keptUntilSaved<Answer extends { success: boolean }>(values: FormValues, sendPart: () => Promise<Answer>) {
            const part = values[name]
            kept = Array.isArray(part) ? part : []
            const answer = await sendPart()
            if (answer.success) kept = []
            return answer
        },
    }
}

/**
 * Sends a list in parts, one call for each, in order, each with the other values as they are, and takes each part the
 * server saves out of the field, so a refused part stops the rest and leaves what was not saved. It gives what the
 * last call gave, or the refusal, and leaves in the store how many parts were saved before that call.
 */
export async function sendInParts<Data extends FormValues, Result>(
    store: FormStore,
    { name, partsOf }: AnyInParts,
    values: Data,
    sendPart: (values: Data) => Promise<ActionReturn<Result>>,
): Promise<ActionReturn<Result>> {
    const parts = partsToSend(partsOf, values[name])
    let answer: ActionReturn<Result> | undefined
    let sent = 0
    for (const part of parts) {
        store.setPartsSent({ sent, of: parts.length })
        answer = await sendPart({ ...values, [name]: part })
        if (!answer.success) break
        store.takeSent(name, part)
        sent += 1
    }
    return answer ?? createActionError('UNKNOWN ERROR')
}

/**
 * The issues that stand in the way of sending the values: with a list sent in parts, those of the first part that
 * has any, since the schema checks what one call sends.
 */
export function checkSent(dataSchema: z.ZodTypeAny, inParts: AnyInParts | undefined, values: FormValues) {
    if (!inParts) return checkValues(dataSchema, values)
    const { name, partsOf } = inParts
    return partsToSend(partsOf, values[name])
        .map(part => checkValues(dataSchema, { ...values, [name]: part }))
        .find(issues => issues.length > 0) ?? []
}

/** The parts of a list, and the empty list as one part, so that what the schema says of it is said. */
function partsToSend(partsOf: AnyInParts['partsOf'], held: unknown): unknown[][] {
    const list: unknown[] = Array.isArray(held) ? held : []
    const parts = partsOf(list)
    return parts.length > 0 ? parts : [list]
}

/** A part that is saved is taken out of the list, so the next is an act of its own, also one of the same values. */
async function sendPartAsAct<Data, Result>(call: Call<Data, Result>, part: Data, retry: RetryKeys) {
    const answer = await call.send(part, retry)
    if (answer.success) retry.succeeded()
    return answer
}

/** Values the check has let through, which the schema has taken, as the compiler cannot follow from a parse. */
export function takenBySchema<Data>(values: FormValues): Data {
    return values as Data
}
