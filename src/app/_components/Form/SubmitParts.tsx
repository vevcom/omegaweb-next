'use client'
import { SubmitterContext } from './submitterContext'
import { ErrorLaidOverForm } from '@/components/Form/FormContext'
import ConfirmedSubmit from '@/components/UI/ConfirmedSubmit'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { useContext, useSyncExternalStore } from 'react'
import type { SubmitterState } from './submitterContext'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/**
 * A button that submits the form around it and looks like nothing of its own, for a button that must
 * look like something else, such as an arrow or an icon, in a submitter given `submitButton={false}`.
 * It cannot be pressed while the form is disabled, and is marked as unavailable while the form starts
 * no submit: while one is under way, or its success shows and nothing was typed since. Given
 * `confirmation` it asks first, as the shared button does. The error of the submit is placed beside it
 * with `Form.SubmitError`.
 */
export function UnstyledSubmitButton({
    children,
    confirmation,
    ...attributes
}: Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'title' | 'aria-label' | 'aria-pressed' | 'autoFocus'> & {
    children: ReactNode,
    confirmation?: Confirmation,
}) {
    const submitter = useSubmitter('Form.UnstyledSubmitButton')
    if (!submitter.rendersForm) {
        throw new Error('Form.UnstyledSubmitButton is inside a form that saves itself, which has no submit.')
    }
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const takesSubmit = useSyncExternalStore(submitter.subscribe, submitter.takesSubmit, submitter.takesSubmit)

    // Disabled only by the form, since a button disabled while it submits takes the focus from whoever pressed it.
    const look = { ...attributes, children, disabled: submitter.disabled, 'aria-disabled': !takesSubmit }
    if (confirmation === undefined) return <button type="submit" {...look} />
    return <ConfirmedSubmit
        text={confirmation}
        pending={submitState === 'pending'}
        success={submitState === 'succeeded'}
        takesPress={takesSubmit}
        disabled={submitter.disabled}
        askingButton={asking => <button {...look} {...asking} />}
    />
}

/** The cross that submits a form which deletes. It always asks first, and has a name since it shows only an icon. */
export function DeleteCross({ label, confirmation, className, icon = faXmark }: {
    label: string,
    confirmation: Confirmation,
    className: string,
    icon?: IconDefinition,
}) {
    return <UnstyledSubmitButton aria-label={label} confirmation={confirmation} className={className}>
        <FontAwesomeIcon icon={icon} />
    </UnstyledSubmitButton>
}

/**
 * The error of the form around it that belongs to no field, as the shared button shows it, and nothing
 * while there is none or a submit is under way. With `errorRoom={false}` the error is laid over what is
 * below the form, so nothing moves when one comes, and looks the same everywhere.
 */
export function SubmitError({ errorRoom, className }: SubmitErrorProps) {
    const submitter = useSubmitter('Form.SubmitError')
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)
    const message = submitState === 'pending' ? undefined : generalErrors.at(0)?.message
    if (errorRoom === false) return <ErrorLaidOverForm>{message}</ErrorLaidOverForm>
    if (message === undefined) return null
    return <p role="alert" className={`
        text-error
        ${className ?? ''}
    `}>{message}</p>
}

type SubmitErrorProps =
    | { errorRoom: false, className?: undefined }
    | { errorRoom?: undefined, className?: string }

function useSubmitter(part: string): SubmitterState {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error(`${part} is not inside a submitter.`)
    return submitter
}

