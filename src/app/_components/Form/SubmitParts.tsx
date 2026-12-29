'use client'
import { SubmitterContext } from './submitterContext'
import { usePickText } from '#pickText'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import { useContext, useSyncExternalStore } from 'react'
import type { SubmitterState } from './submitterContext'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/**
 * A button that submits the form around it and looks like nothing of its own, for a button that must
 * look like something else, such as an arrow or an icon, in a submitter given `submitButton={false}`.
 * It cannot be pressed while the form is disabled, and is marked as unavailable while a submit is
 * under way or its success shows, when the form starts no other. The error of the submit is placed
 * beside it with `Form.SubmitError`.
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

/**
 * The error of the form around it that belongs to no field, as the shared button shows it, and nothing
 * while there is none or a submit is under way. With `errorRoom={false}` the error is laid over what is
 * below it, so nothing moves when one comes.
 */
export function SubmitError({ errorRoom, className }: { errorRoom?: false, className?: string }) {
    const submitter = useSubmitter('Form.SubmitError')
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)
    const pickText = usePickText()
    const message = submitState === 'pending' ? undefined : pickText(generalErrors.at(0)?.message)
    if (errorRoom === false) {
        return <ErrorLaidOverHere role="alert" className={`
            text-error
            ${className ?? ''}
        `}>{message}</ErrorLaidOverHere>
    }
    if (message === undefined) return null
    return <p role="alert" className={`
        text-error
        ${className ?? ''}
    `}>{message}</p>
}

function useSubmitter(part: string): SubmitterState {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error(`${part} is not inside a submitter.`)
    return submitter
}

