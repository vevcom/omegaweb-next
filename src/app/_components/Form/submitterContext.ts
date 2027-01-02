'use client'
import { createContext, useContext, useSyncExternalStore } from 'react'
import type { FormStore, SubmitState } from './formStore'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'
import type { Colors } from '@/components/UI/SubmitButton'
import type { ErrorMessage } from '@/services/error'

/** What a part of a form may ask of the submitter it is inside, whichever that is. It is null outside every submitter. */
export const SubmitterContext = createContext<SubmitterState | null>(null)

type SubmitterState = SelfSavingState | SubmittedState

type SelfSavingState = ReadOfForm & { saves: 'BY_ITSELF' }

type SubmittedState = ReadOfForm & {
    saves: 'WHEN_SUBMITTED',
    takesSubmit: () => boolean,
    disabled: boolean,
    submitColor: Colors,
}

type ReadOfForm = {
    subscribe: Subscribe,
    saveStatus: () => SaveStatus,
    submitState: () => SubmitState,
    generalErrors: () => ErrorMessage[],
    refusals: () => number,
}

export function selfSavingStateOf(store: FormStore): SubmitterState {
    return { ...readOf(store), saves: 'BY_ITSELF' }
}

export function submittedStateOf(store: FormStore, { disabled, submitColor, leaving = false }: {
    disabled: boolean,
    submitColor: Colors,
    leaving?: boolean,
}): SubmitterState {
    return {
        ...readOf(store),
        saves: 'WHEN_SUBMITTED',
        takesSubmit: () => !leaving && store.takesSubmit(),
        disabled,
        submitColor,
    }
}

export function useSubmitter(part: string): SubmitterState {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error(`${part} is not inside a submitter.`)
    return submitter
}

export function useSubmitterWithButton(part: string): SubmittedState {
    const submitter = useSubmitter(part)
    if (submitter.saves === 'BY_ITSELF') {
        throw new Error(`${part} is inside a form that saves itself, which has no submit.`)
    }
    return submitter
}

export function useReading<Value>(subscribe: Subscribe, read: () => Value): Value {
    return useSyncExternalStore(subscribe, read, read)
}

type Subscribe = (listener: () => void) => () => void

function readOf(store: FormStore): ReadOfForm {
    return {
        subscribe: store.subscribeToForm,
        saveStatus: store.saveStatus,
        submitState: store.submitState,
        generalErrors: store.generalErrors,
        refusals: store.refusals,
    }
}
