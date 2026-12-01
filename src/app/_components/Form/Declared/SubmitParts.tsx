'use client'
import { SubmitterContext } from './submitterContext'
import { errorRoomClassName } from '@/components/Form/constants'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import { SubmitPending, SubmitSucceeded } from '@/components/UI/SubmitButton'
import { useContext, useSyncExternalStore } from 'react'
import type { SubmitterState } from './submitterContext'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/**
 * A button that submits the form around it and looks like nothing of its own, for a button that must
 * look like something else, such as an arrow or an icon, in a submitter given `submitButton={false}`.
 * It cannot be pressed while the form is disabled, and is marked as unavailable while a submit is
 * under way or its success shows, when the form starts no other. What the shared button shows of
 * the submit is placed beside it with `Form.ShowLoading`, `Form.ShowSucceeded` and `Form.SubmitError`.
 */
export function UnstyledSubmitButton({
    children,
    ...attributes
}: Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'title' | 'aria-label' | 'aria-pressed' | 'autoFocus'> & {
    children: ReactNode,
}) {
    const submitter = useSubmitter('Form.UnstyledSubmitButton')
    if (!submitter.rendersForm) {
        throw new Error('Form.UnstyledSubmitButton is inside a form that saves itself, which has no submit.')
    }
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)

    // Disabled only by the form, since a button disabled while it submits takes the focus from whoever pressed it.
    return <button type="submit" {...attributes} disabled={submitter.disabled} aria-disabled={submitState !== 'idle'}>
        {children}
    </button>
}

/** Its children while the form around it submits, and otherwise nothing. Without children, what the shared button shows. */
export function ShowLoading({ children }: { children?: ReactNode }) {
    const submitter = useSubmitter('Form.ShowLoading')
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    if (submitState !== 'pending') return null
    return children ?? <SubmitPending />
}

/**
 * Its children for a moment after the form around it has submitted, and otherwise nothing. Without
 * children, what the shared button shows.
 */
export function ShowSucceeded({ children }: { children?: ReactNode }) {
    const submitter = useSubmitter('Form.ShowSucceeded')
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    if (submitState !== 'succeeded') return null
    return children ?? <SubmitSucceeded />
}

/**
 * The error of the form around it that belongs to no field, as the shared button shows it, and nothing
 * while there is none or a submit is under way. With `keepRoom` it keeps the room a field keeps for its
 * error, so nothing moves when one comes, and with `errorRoom={false}` it keeps none and the error is
 * laid over what is below it.
 */
export function SubmitError({ keepRoom = false, errorRoom, className }: {
    className?: string,
} & ({ keepRoom?: boolean, errorRoom?: undefined } | { keepRoom?: false, errorRoom: false })) {
    const submitter = useSubmitter('Form.SubmitError')
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)
    const message = submitState === 'pending' ? undefined : generalErrors.at(0)?.message
    if (errorRoom === false) {
        return <ErrorLaidOverHere role="alert" className={`
            text-error
            ${className ?? ''}
        `}>{message}</ErrorLaidOverHere>
    }
    if (message === undefined && !keepRoom) return null
    return <p role="alert" className={`
        text-error
        ${keepRoom ? errorRoomClassName : ''}
        ${className ?? ''}
    `}>{message}</p>
}

function useSubmitter(part: string): SubmitterState {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error(`${part} is not inside a submitter.`)
    return submitter
}

