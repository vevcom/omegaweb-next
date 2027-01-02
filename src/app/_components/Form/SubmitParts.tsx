'use client'
import { useReading, useSubmitter, useSubmitterWithButton } from './submitterContext'
import { ErrorLaidOverHere } from '@/components/Form/FormContext'
import ConfirmedSubmit from '@/components/UI/ConfirmedSubmit'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

/**
 * A button that submits the form around it and must look like something else than one, such as an arrow, in a submitter
 * given `submitButton={false}`. The error of the submit is placed beside it with `Form.SubmitError`.
 */
export function UnstyledSubmitButton({
    children,
    confirmation,
    ...attributes
}: Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'title' | 'aria-label' | 'aria-pressed' | 'autoFocus'> & {
    children: ReactNode,
    confirmation?: Confirmation,
}) {
    const submitter = useSubmitterWithButton('Form.UnstyledSubmitButton')
    const submitState = useReading(submitter.subscribe, submitter.submitState)
    const takesSubmit = useReading(submitter.subscribe, submitter.takesSubmit)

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

/** The error of the form around it that belongs to no field, laid over what is below it with `errorRoom={false}`. */
export function SubmitError({ errorRoom, className }: { errorRoom?: false, className?: string }) {
    const submitter = useSubmitter('Form.SubmitError')
    const submitState = useReading(submitter.subscribe, submitter.submitState)
    const generalErrors = useReading(submitter.subscribe, submitter.generalErrors)
    const message = submitState === 'pending' ? undefined : generalErrors.at(0)?.message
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
