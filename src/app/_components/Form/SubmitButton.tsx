'use client'
import { useOwnStore } from './Field'
import { SubmitterContext } from './submitterContext'
import UISubmitButton from '@/components/UI/SubmitButton'
import { useContext, useId, useSyncExternalStore } from 'react'
import type { FormStore } from './formStore'
import type { Colors } from '@/components/UI/SubmitButton'
import type { Confirmation } from '@/components/UI/ConfirmedSubmit'
import type { Context, ReactNode } from 'react'

/**
 * The button of the form around it, placed where the form wants it when the submitter leaves its own
 * out with `submitButton={false}`. It submits that form and shows its pending, its success and the
 * errors that belong to no field, and cannot be pressed while the form is disabled. It takes the look
 * the form's own button takes, and the submitter's `submitColor` when given no colour.
 */
export default function SubmitButton(look: ButtonLook) {
    return <ButtonOfForm {...look} part="Form.SubmitButton.Styled" />
}

/**
 * A button of a form that has several, which sends the values of `sends` beside the fields when it is pressed. The
 * form remembers which was pressed last: that one shows of the submit what `Form.SubmitButton.Styled` does, and the
 * others show nothing and cannot be pressed meanwhile. Enter in a field presses the first of them.
 */
export function makeSubmit(OwnStoreContext: Context<FormStore | null>) {
    return function Submit({ sends, ...look }: ButtonLook & { sends: object }) {
        const store = useOwnStore(OwnStoreContext, 'A submit button')
        const button = useId()
        const submittedFrom = useSyncExternalStore(store.subscribeToForm, store.submittedFrom, store.submittedFrom)

        return <ButtonOfForm
            {...look}
            part="Submit"
            pressed={submittedFrom === button}
            onSubmitClick={() => store.submitFrom(button, sends)}
        />
    }
}

/** A submit button of a schema: `sends` is held to the names and the types of the schema's input. */
export type SubmitOf<Input> = <Name extends keyof Input>(props: ButtonLook & { sends: Pick<Input, Name> }) => ReactNode

type ButtonLook = {
    children: ReactNode,
    color?: Colors,
    className?: string,
    confirmation?: Confirmation,
}

function ButtonOfForm({ part, pressed = true, onSubmitClick, children, color, className, confirmation }: ButtonLook & {
    part: string,
    pressed?: boolean,
    onSubmitClick?: () => void,
}) {
    const submitter = useContext(SubmitterContext)
    if (!submitter) throw new Error(`${part} is not inside a submitter.`)
    if (!submitter.rendersForm) {
        throw new Error(`${part} is inside a form that saves itself, which has no submit.`)
    }
    const submitState = useSyncExternalStore(submitter.subscribe, submitter.submitState, submitter.submitState)
    const takesSubmit = useSyncExternalStore(submitter.subscribe, submitter.takesSubmit, submitter.takesSubmit)
    const generalErrors = useSyncExternalStore(submitter.subscribe, submitter.generalErrors, submitter.generalErrors)

    return <UISubmitButton
        color={color ?? submitter.submitColor}
        className={className}
        confirmation={confirmation}
        success={pressed && submitState === 'succeeded'}
        pending={pressed && submitState === 'pending'}
        generalErrors={pressed ? generalErrors : undefined}
        takesPress={takesSubmit}
        disabled={submitter.disabled || (!pressed && !takesSubmit)}
        onSubmitClick={onSubmitClick}
    >
        {children}
    </UISubmitButton>
}
