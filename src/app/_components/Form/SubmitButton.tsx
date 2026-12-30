'use client'
import { SubmitterContext } from './submitterContext'
import UISubmitButton from '@/components/UI/SubmitButton'
import { useContext, useSyncExternalStore } from 'react'
import type { Colors } from '@/components/UI/SubmitButton'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { ReactNode } from 'react'

/**
 * The button of the form around it, placed where the form wants it when the submitter leaves its own
 * out with `submitButton={false}`. It submits that form and shows its pending, its success and the
 * errors that belong to no field, and cannot be pressed while the form is disabled. It takes the look
 * the form's own button takes, and the submitter's `submitColor` when given no colour.
 */
export default function SubmitButton({ children, color, className, confirmation }: {
    children: ReactNode,
    color?: Colors,
    className?: string,
    confirmation?: Confirmation,
}) {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error('Form.SubmitButton is not inside a submitter.')
    if (!submitter.rendersForm) {
        throw new Error('Form.SubmitButton is inside a form that saves itself, which has no submit.')
    }
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const takesSubmit = useSyncExternalStore(submitter.subscribe, submitter.takesSubmit, submitter.takesSubmit)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)

    return <UISubmitButton
        color={color ?? submitter.submitColor}
        className={className}
        confirmation={confirmation}
        success={submitState === 'succeeded'}
        pending={submitState === 'pending'}
        generalErrors={generalErrors}
        takesPress={takesSubmit}
        disabled={submitter.disabled}
    >
        {children}
    </UISubmitButton>
}
