'use client'
import { useOwnStore } from './Field'
import { useReading, useSubmitterWithButton } from './submitterContext'
import UISubmitButton from '@/components/UI/SubmitButton'
import { useId } from 'react'
import type { FormStore } from './formStore'
import type { Colors } from '@/components/UI/SubmitButton'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { Context, ReactNode } from 'react'

/** The form's own button, placed where the form wants it, in a submitter given `submitButton={false}`. */
export default function SubmitButton(look: ButtonLook) {
    return <ButtonOfForm {...look} part="Form.SubmitButton" />
}

/**
 * A button of a form that has several, which sends `sends` beside the fields. The one pressed last shows the submit, and
 * the others cannot be pressed meanwhile. Enter in a field presses the first of them.
 */
export function makeSubmit(OwnStoreContext: Context<FormStore | null>) {
    return function Submit({ sends, ...look }: ButtonLook & { sends: object }) {
        const store = useOwnStore(OwnStoreContext, 'A submit button')
        const button = useId()
        const submittedFrom = useReading(store.subscribeToForm, store.submittedFrom)

        return <ButtonOfForm
            {...look}
            part="Submit"
            showsSubmit={submittedFrom === button}
            onSubmitClick={() => store.submitFrom(button, sends)}
        />
    }
}

export type SubmitOf<Input> = <Name extends keyof Input>(props: ButtonLook & { sends: Pick<Input, Name> }) => ReactNode

type ButtonLook = {
    children: ReactNode,
    color?: Colors,
    className?: string,
    confirmation?: Confirmation,
}

export function ButtonOfForm({
    part,
    showsSubmit = true,
    waitsForAnother = false,
    nothingToSubmit = false,
    onSubmitClick,
    children,
    color,
    className,
    confirmation,
}: ButtonLook & {
    part: string,
    showsSubmit?: boolean,
    waitsForAnother?: boolean,
    nothingToSubmit?: boolean,
    onSubmitClick?: () => void,
}) {
    const submitter = useSubmitterWithButton(part)
    const submitState = useReading(submitter.subscribe, submitter.submitState)
    const takesSubmit = useReading(submitter.subscribe, submitter.takesSubmit)
    const generalErrors = useReading(submitter.subscribe, submitter.generalErrors)

    const succeeded = submitState === 'succeeded'
    const anotherShowsSubmit = !showsSubmit && !takesSubmit

    return <UISubmitButton
        color={color ?? submitter.submitColor}
        className={className}
        confirmation={confirmation}
        success={showsSubmit && succeeded}
        pending={waitsForAnother || (showsSubmit && submitState === 'pending')}
        generalErrors={showsSubmit ? generalErrors : undefined}
        takesPress={takesSubmit}
        disabled={submitter.disabled || anotherShowsSubmit || (nothingToSubmit && !succeeded)}
        onSubmitClick={onSubmitClick}
    >
        {children}
    </UISubmitButton>
}
