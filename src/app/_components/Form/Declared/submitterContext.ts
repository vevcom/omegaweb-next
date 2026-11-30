'use client'
import { createContext } from 'react'
import type { FormStore, SubmitState } from './formStore'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'
import type { Colors } from '@/components/UI/SubmitButton'
import type { ErrorMessage } from '@/services/error'

/**
 * What a part of a form reads of the submitter it is inside, whichever submitter that is: the state
 * of its save and of its submit, the errors that belong to no field, how many submits it has
 * refused, whether it is disabled and the colour of its button, and nothing of its values. It is
 * null outside every submitter.
 */
export const SubmitterContext = createContext<SubmitterState | null>(null)

export type SubmitterState = {
    subscribe: (listener: () => void) => () => void,
    saveStatus: () => SaveStatus,
    submitState: () => SubmitState,
    generalErrors: () => ErrorMessage[],
    refusals: () => number,
    disabled: boolean,
    submitColor: Colors,
}

export function submitterStateOf(
    store: FormStore,
    { disabled, submitColor }: { disabled: boolean, submitColor: Colors },
): SubmitterState {
    return {
        subscribe: store.subscribeToForm,
        saveStatus: store.saveStatus,
        submitState: store.submitState,
        generalErrors: store.generalErrors,
        refusals: store.refusals,
        disabled,
        submitColor,
    }
}
