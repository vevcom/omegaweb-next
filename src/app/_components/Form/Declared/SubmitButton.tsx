'use client'
import { SubmitterContext } from './submitterContext'
import UISubmitButton from '@/components/UI/SubmitButton'
import { useContext, useSyncExternalStore } from 'react'
import type { Colors, Confirmation } from '@/components/UI/SubmitButton'
import type { ReactNode } from 'react'

/**
 * The button of the form around it, placed where the form wants it when the submitter leaves its own
 * out with `submitButton={false}`. It submits that form and shows its pending, its success and the
 * errors that belong to no field, and cannot be pressed while the form is disabled. It takes the look
 * the form's own button takes, and the submitter's `submitColor` when given no colour.
 */
export default function SubmitButton({ children, color, className, confirmation, pressed = true }: {
    children: ReactNode,
    color?: Colors,
    className?: string,
    confirmation?: Confirmation,
    /**
     * False for a button of several that the submit did not come from: it shows nothing of the submit, and cannot be
     * pressed while one is under way or its success shows.
     */
    pressed?: boolean,
}) {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error('Form.SubmitButton is not inside a submitter.')
    if (!submitter.rendersForm) {
        throw new Error('Form.SubmitButton is inside a form that saves itself, which has no submit.')
    }
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)

    return <UISubmitButton
        color={color ?? submitter.submitColor}
        className={className}
        confirmation={confirmation}
        success={pressed && submitState === 'succeeded'}
        pending={pressed && submitState === 'pending'}
        generalErrors={pressed ? generalErrors : undefined}
        disabled={submitter.disabled || (!pressed && submitState !== 'idle')}
    >
        {children}
    </UISubmitButton>
}
