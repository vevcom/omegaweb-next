import SubmitButtonContent from './SubmitButtonContent'
import { PopUpDialog } from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import { PopUpContext } from '@/contexts/PopUp'
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { MouseEvent, ReactNode, Ref } from 'react'

/**
 * How long the confirmation dialog stays up after a successful submit, so that the check mark is
 * seen before the dialog closes itself. A pop-up the form is in closes later than this, so that the
 * button that asked has the focus by then.
 */
const CONFIRMATION_CLOSE_DELAY = 1000

// The answers to a confirmation share a size, whatever the button that asks looks like.
const answerClassName = 'w-24 m-0 transition-colors duration-300 ease-in-out'

/** The question asked before a form is submitted. None is asked where it is left out. */
export type Confirmation = string

type AskingButtonProps = {
    type: 'submit' | 'button',
    ref: Ref<HTMLButtonElement>,
    onClick: (event: MouseEvent<HTMLButtonElement>) => void,
    disabled?: boolean,
}
type RenderAskingButton = (props: AskingButtonProps) => ReactNode

/**
 * A button that asks before the form around it is submitted, and the question. `askingButton` renders
 * the button, with a look of its own and what it is given here. A "Ja" given as `onYes` is run in place of a submit.
 */
export default function ConfirmedSubmit({
    text,
    pending,
    success,
    takesPress = !success,
    disabled,
    onSubmitClick,
    onYes,
    askingButton,
}: {
    text: string,
    pending?: boolean,
    success: boolean,
    /** Whether a "Ja" is taken while the success shows, as when something was typed since. */
    takesPress?: boolean,
    disabled?: boolean,
    /** Run by the click that submits, before the form does, and not by the one that asks. */
    onSubmitClick?: () => void,
    /** For a form that saves itself, which has no submit. The question closes at once, and the form shows the save. */
    onYes?: () => void,
    askingButton: RenderAskingButton,
}) {
    const [asked, setAsked] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const questionId = useId()
    // Outside the form, whose classes would reach the question too.
    const container = useContext(PopUpContext)?.container
    const askingButtonRef = useRef<HTMLButtonElement>(null)
    const noButtonRef = useRef<HTMLButtonElement>(null)

    // A refusal is shown in the form, which the question stands in front of.
    if (submitted && !pending) {
        setSubmitted(false)
        if (!success) setAsked(false)
    }

    const submitsAgain = useRef(false)
    useLayoutEffect(() => {
        submitsAgain.current = Boolean(pending)
    }, [pending])

    // The confirmation asks a question that a successful submit has now answered - leaving it up
    // means the user has to dismiss a dialog for something that already happened.
    useEffect(() => {
        if (!success) return undefined
        let closed = false
        const close = () => {
            if (!closed) setAsked(false)
            closed = true
        }
        // Closed within the timer: a pop-up whose own timer is due by then closes after the focus is back at the button.
        const timeout = setTimeout(() => flushSync(close), CONFIRMATION_CLOSE_DELAY)
        return () => {
            clearTimeout(timeout)
            // A change in the form ends the success before the delay has passed. A new "Ja" shows its wait here.
            if (!submitsAgain.current) close()
        }
    }, [success])

    return (
        <>
            {/* A submit button where the form has a submit, so Enter in a field presses it and is asked too. */}
            <AskingButton
                render={askingButton}
                type={onYes ? 'button' : 'submit'}
                ref={askingButtonRef}
                onClick={event => {
                    event.preventDefault()
                    // The question covers the form, so the browser could not show which field it refuses once it is asked.
                    if (event.currentTarget.form?.reportValidity() === false) return
                    setAsked(true)
                }}
                disabled={disabled}
            />
            {asked && container && createPortal(
                <PopUpDialog
                    triggerRef={askingButtonRef}
                    firstFocusRef={noButtonRef}
                    close={() => setAsked(false)}
                    ariaLabelledBy={questionId}
                >
                    <p id={questionId}>{text}</p>
                    <div className="flex justify-center gap-2 mt-4">
                        <Button
                            ref={noButtonRef}
                            className={answerClassName}
                            type="button"
                            color="neutral"
                            onClick={() => setAsked(false)}
                        >
                            Nei
                        </Button>
                        <Button
                            className={answerClassName}
                            // Not disabled meanwhile, which would take the focus from it.
                            aria-disabled={pending || !takesPress}
                            color={success ? 'success' : 'error'}
                            type="button"
                            disabled={disabled}
                            // Submits within the click, so what is rendered after it knows whether the form was refused.
                            onClick={() => {
                                if (pending || !takesPress) return
                                if (onYes) {
                                    setAsked(false)
                                    onYes()
                                    return
                                }
                                onSubmitClick?.()
                                askingButtonRef.current?.form?.requestSubmit()
                                setSubmitted(true)
                            }}
                        >
                            <SubmitButtonContent pending={pending} success={success}>Ja</SubmitButtonContent>
                        </Button>
                    </div>
                </PopUpDialog>,
                container
            )}
        </>
    )
}

function AskingButton({ render, ...asking }: AskingButtonProps & { render: RenderAskingButton }) {
    return render(asking)
}
