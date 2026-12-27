'use client'
import { createContext } from 'react'
import type { FormStore, SubmitState } from './formStore'
import type { SaveStatus } from '@/components/UI/SaveStatusIcon'
import type { Colors } from '@/components/UI/SubmitButton'
import type { ErrorMessage } from '@/services/error'

/**
 * What a part of a form reads of the submitter it is inside, whichever submitter that is: the state
 * of its save and of its submit, whether a submit would start now, the errors that belong to no
 * field, how many submits it has refused, whether it is disabled, the colour of its button and
 * whether it renders a `<form>`, and nothing of its values. It is null outside every submitter.
 */
export const SubmitterContext = createContext<SubmitterState | null>(null)

export type SubmitterState = {
    subscribe: (listener: () => void) => () => void,
    saveStatus: () => SaveStatus,
    submitState: () => SubmitState,
    takesSubmit: () => boolean,
    generalErrors: () => ErrorMessage[],
    refusals: () => number,
    disabled: boolean,
    submitColor: Colors,
    /** A form that saves itself renders none, and so may hold other submitters. */
    rendersForm: boolean,
}

export function submitterStateOf(
    store: FormStore,
    { disabled, submitColor, rendersForm, leaving = false }: {
        disabled: boolean,
        submitColor: Colors,
        rendersForm: boolean,
        /** From a success until the page or the pop-up of the form is gone, when it takes no submit. */
        leaving?: boolean,
    },
): SubmitterState {
    return {
        subscribe: store.subscribeToForm,
        saveStatus: store.saveStatus,
        submitState: store.submitState,
        takesSubmit: () => !leaving && store.takesSubmit(),
        generalErrors: store.generalErrors,
        refusals: store.refusals,
        disabled,
        submitColor,
        rendersForm,
    }
}
