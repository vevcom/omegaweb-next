import SubmitButtonContent from './SubmitButtonContent'
import { PopUpDialog } from '@/components/PopUp/PopUp'
import { focusIfNowhere } from '@/components/PopUp/focusIfNowhere'
import Button from '@/components/UI/Button'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { MouseEvent, ReactNode, Ref } from 'react'

/**
 * How long the confirmation dialog stays up after a successful submit, so that the check mark is
 * seen before the dialog closes itself.
 */
const CONFIRMATION_CLOSE_DELAY = 2000

// The answers to a confirmation share a size, whatever the button that asks looks like.
const answerClassName = 'w-24 m-0 transition-colors duration-300 ease-in-out'

/** The question asked before a form is submitted. None is asked where it is left out. */
export type Confirmation = string | {
    confirm: boolean,
    text?: string,
}

type AskingButtonProps = {
    type: 'button',
    ref: Ref<HTMLButtonElement>,
    onClick: () => void,
    disabled?: boolean,
    'data-confirms-submit': true,
}
type RenderAskingButton = (props: AskingButtonProps) => ReactNode

/**
 * A button that asks before the form around it is submitted, and the question. `askingButton` renders
 * the button, with a look of its own and what it is given here.
 */
export default function ConfirmedSubmit({
    text,
    pending,
    success,
    takesPress = !success,
    disabled,
    onSubmitClick,
    askingButton,
}: {
    text?: string,
    pending?: boolean,
    success: boolean,
    /** Whether a "Ja" is taken while the success shows, as when something was typed since. */
    takesPress?: boolean,
    disabled?: boolean,
    /** Run by the click that submits, before the form does, and not by the one that asks. */
    onSubmitClick?: () => void,
    askingButton: RenderAskingButton,
}) {
    const [confirmedOpen, setConfirmedOpen] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const popUpKey = useId()
    const questionId = useId()
    const popUpContext = useContext(PopUpContext)
    // Showing the confirmation as a pop-up of its own would replace the pop-up, and with it the form
    // the confirmation is about to submit, so inside one it is asked in place instead.
    const insidePopUp = useContext(InsidePopUpContext)
    // The real submit button must stay inside the <form>'s DOM tree. The popup
    // is shown through a portal where the PopUpProvider shows pop-ups, outside
    // the form's DOM, so a submit button rendered there has nothing to submit.
    const realSubmitRef = useRef<HTMLButtonElement>(null)
    const askingButtonRef = useRef<HTMLButtonElement>(null)
    const noButtonRef = useRef<HTMLButtonElement>(null)
    const answered = useRef(false)

    const yes = <SubmitButtonContent pending={pending} success={success}>Ja</SubmitButtonContent>
    const yesColor = success ? 'success' : 'error'
    const questionWith = (yesButton: ReactNode) => (
        <div>
            <p id={questionId}>{text || 'Er du sikker?'}</p>
            <div className="flex justify-center gap-2 mt-4">
                <Button
                    ref={noButtonRef}
                    className={answerClassName}
                    type="button"
                    color="neutral"
                    onClick={() => setConfirmedOpen(false)}
                >
                    Nei
                </Button>
                {yesButton}
            </div>
        </div>
    )
    const button = (
        <AskingButton
            render={askingButton}
            type="button"
            ref={askingButtonRef}
            onClick={() => setConfirmedOpen(true)}
            disabled={disabled}
            data-confirms-submit
        />
    )

    // A refusal is shown in the form, which the dialog stands in front of.
    if (submitted && !pending) {
        setSubmitted(false)
        if (!success) setConfirmedOpen(false)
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
            if (!closed) setConfirmedOpen(false)
            closed = true
        }
        const timeout = setTimeout(close, CONFIRMATION_CLOSE_DELAY)
        return () => {
            clearTimeout(timeout)
            // A change in the form ends the success before the delay has passed. A new "Ja" shows its wait here.
            if (!submitsAgain.current) close()
        }
    }, [success])

    const show = popUpContext?.show
    const remove = popUpContext?.remove
    useEffect(() => {
        if (!show || !remove || insidePopUp || !confirmedOpen) return undefined
        show(popUpKey)
        return () => remove(popUpKey)
    }, [confirmedOpen, popUpKey, insidePopUp, show, remove])

    // Inside a pop-up the question and the button that asks take each other's place, and the focus goes with the one
    // that is taken away.
    const asked = useRef(false)
    useEffect(() => {
        if (!insidePopUp || asked.current === confirmedOpen) return
        asked.current = confirmedOpen
        focusIfNowhere(confirmedOpen ? noButtonRef.current : askingButtonRef.current)
    }, [confirmedOpen, insidePopUp])

    // Enter in a field presses the form's first submit button, so it asks too, and submits only for the dialog's "Ja".
    const submitOnceAnswered = (event: MouseEvent) => {
        if (!answered.current) {
            event.preventDefault()
            setConfirmedOpen(true)
            return
        }
        answered.current = false
        onSubmitClick?.()
    }
    const realSubmitButton = (
        <button
            ref={realSubmitRef}
            type="submit"
            disabled={disabled}
            onClick={submitOnceAnswered}
            aria-hidden="true"
            tabIndex={-1}
            className="w-[0.1px] max-w-[0.1px] h-[0.1px] opacity-0 overflow-hidden absolute -z-1"
        />
    )

    // Before the question, whose "Ja" is a submit button too, so Enter in a field does not answer it.
    if (insidePopUp) {
        return (
            <>
                {realSubmitButton}
                {confirmedOpen ? questionWith(
                    <Button
                        className={answerClassName}
                        aria-disabled={pending || !takesPress}
                        color={yesColor}
                        type="submit"
                        disabled={disabled}
                        onClick={onSubmitClick}
                    >
                        {yes}
                    </Button>
                ) : button}
            </>
        )
    }
    return (
        <>
            {button}
            {confirmedOpen && popUpContext?.keyOfCurrentNode === popUpKey && popUpContext.container && createPortal(
                <PopUpDialog
                    triggerRef={askingButtonRef}
                    close={() => setConfirmedOpen(false)}
                    ariaLabelledBy={questionId}
                >
                    {questionWith(
                        <Button
                            className={answerClassName}
                            aria-disabled={pending || !takesPress}
                            color={yesColor}
                            type="button"
                            disabled={disabled || pending || !takesPress}
                            onClick={() => {
                                answered.current = true
                                realSubmitRef.current?.click()
                                setSubmitted(true)
                            }}
                        >
                            {yes}
                        </Button>
                    )}
                </PopUpDialog>,
                popUpContext.container
            )}
            {realSubmitButton}
        </>
    )
}

function AskingButton({ render, ...asking }: AskingButtonProps & { render: RenderAskingButton }) {
    return render(asking)
}
