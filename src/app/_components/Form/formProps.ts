import type { PresentedProps } from './EditMode'
import type { FormStore, FormValues } from './formStore'
import type { KeptParts } from './sending'
import type { Colors } from '@/components/UI/SubmitButton'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { Call } from '@/hooks/capabilities/callOf'
import type { ReactNode } from 'react'

/** What a submitter takes of the form itself, and how it presents itself, beside its body. */
export type FormProps<Data, NavigateWith> = NavigateWithInput<NavigateWith> & SavedBy & PresentedProps & {
    title?: string,
    submitText?: ReactNode,
    submitColor?: Colors,
    buttonClassName?: string,
    confirmation?: Confirmation,
    refreshOnSuccess?: boolean,
    /**
     * Closes the pop-up the form stands in after a success, and does nothing in none. A form in the overlay of the edit
     * mode closes that also when this is left out.
     */
    closePopUpOnSuccess?: boolean,
    /**
     * How long after a success the pop-up of `closePopUpOnSuccess` stays open to be read, where the form still takes
     * input. Left out, the pop-up closes after two seconds, in which the form takes none.
     */
    closePopUpDelayMs?: number,
    /**
     * What the fields start as. Given again with other values, such as by a page refreshed after a
     * save, they are taken when nothing is unsaved, and are otherwise what discard puts back.
     */
    defaultValues?: Partial<Data>,
    /**
     * Puts the button in a bar at the bottom that says whether anything is unsaved and offers to
     * discard it. The form takes no input while a save and its refresh are under way.
     */
    saveBar?: boolean,
    /** False leaves the form's own button out, for a `Form.SubmitButton` placed in the body. */
    submitButton?: boolean,
    className?: string,
}

/**
 * A form that saves itself has no button to disable or to put in a bar, and may lay its error of no
 * field over what is below it.
 */
type SavedBy = {
    /**
     * Saves a second after the last change, and at once when a field is left or the form is taken
     * away. It is read once, when the form is first rendered. It renders no `<form>`, so it may hold
     * other submitters, and Enter in a field does not save it.
     */
    autosave: true,
    disabled?: undefined,
    saveBar?: undefined,
    /**
     * False lays the form's own error that belongs to no field over what is below the form, so
     * nothing moves when it comes or goes.
     */
    errorRoom?: boolean,
} | {
    autosave?: false,
    /** Its buttons cannot be pressed and Enter in a field does not submit. Why is the page's to say. */
    disabled?: boolean,
    errorRoom?: undefined,
}

/** What the bound `navigateOnSuccess` is given beside the values saved, such as the config of the pages it goes to. */
type NavigateWithInput<NavigateWith> = [NavigateWith] extends [undefined]
    ? { navigateWith?: undefined }
    : { navigateWith: NavigateWith }

export type DecidedFormProps<Data, NavigateWith, Result, Sent> =
    & FormProps<Data, NavigateWith>
    & {
        call: Call<Sent, Result>,
        /** What the form submits for, as `targetKeyOf` gives it. */
        target: string,
        children?: ReactNode,
    }

export type SubmittedFormProps<NavigateWith, Result, Sent> =
    & Omit<DecidedFormProps<unknown, undefined, Result, Sent>, ReadAroundIt | 'defaultValues' | 'navigateWith'>
    & {
        store: FormStore,
        /** Of a form that sends a list in parts. */
        parts: KeptParts | undefined,
        defaultValues: FormValues | undefined,
        navigateWith?: NavigateWith,
    }

type ReadAroundIt = 'title' | 'autosave' | 'errorRoom' | keyof PresentedProps
