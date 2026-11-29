'use client'
import { SubmitterContext } from './submitterContext'
import UISubmitButton from '@/components/UI/SubmitButton'
import { useContext, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

/**
 * The button of the form around it, placed where the form wants it when the submitter leaves its own
 * out with `submitButton={false}`. It submits that form and shows its pending, its success and the
 * errors that belong to no field.
 */
export default function SubmitButton({ children }: { children: ReactNode }) {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error('Form.SubmitButton is not inside a submitter.')
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)

    return <UISubmitButton
        color="primary"
        success={submitState === 'succeeded'}
        pending={submitState === 'pending'}
        generalErrors={generalErrors}
    >
        {children}
    </UISubmitButton>
}
