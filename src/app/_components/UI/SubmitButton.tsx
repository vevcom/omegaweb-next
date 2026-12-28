import styles from './SubmitButton.module.scss'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { PopUpDialog } from '@/components/PopUp/PopUp'
import Button from '@/components/UI/Button'
import { errorRoomClassName } from '@/components/Form/constants'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import { useContext, useEffect, useId, useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import { createPortal, useFormStatus } from 'react-dom'
import type { LanguageNode, LanguageText } from '@/lib/languages'
import type { ErrorMessage } from '@/services/error'
import type { ReactNode } from 'react'
import type { PropTypes as ButtonPropTypes } from '@/components/UI/Button'

/**
 * How long the confirmation dialog stays up after a successful submit, so that the check mark is
 * seen before the dialog closes itself.
 */
const CONFIRMATION_CLOSE_DELAY = 2000

export type Colors = ButtonPropTypes['color']
export type Confirmation = {
    confirm: boolean,
    text?: LanguageText,
}

const submitButtonClassName = 'w-40 m-0 transition-colors duration-300 ease-in-out'
// The answers to a confirmation share a size, and ignore the caller's class and color, which
// style the button that asks the question.
const confirmationButtonClassName = 'w-24 m-0 transition-colors duration-300 ease-in-out'

export default function SubmitButton({
    children,
    generalErrors,
    success,
    color,
    confirmation,
    className,
    pending,
    disabled,
    onSubmitClick,
}: {
    children: LanguageNode,
    generalErrors?: ErrorMessage[],
    success: boolean,
    color: Colors,
    confirmation?: Confirmation,
    className?: string,
    pending?: boolean,
    disabled?: boolean,
    /** Run by the click that submits, before the form does, and not by the one that opens the confirmation. */
    onSubmitClick?: () => void,
}) {
    const pickText = usePickText()
    const formStatus = useFormStatus()
    pending ??= formStatus.pending

    const [confirmedOpen, setConfirmedOpen] = useState(false)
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
    const confirmationTriggerRef = useRef<HTMLButtonElement>(null)

    const renderButtonContent = (label: LanguageNode) => {
        if (pending) return <SubmitPending />
        if (success) return <SubmitSucceeded />
        return label
    }
    const submitButton = (label: LanguageNode, isConfirmation = false) => {
        const idleColor = isConfirmation ? 'error' : color
        return (
            <Button
                className={isConfirmation ? confirmationButtonClassName : `
                    ${submitButtonClassName}
                    ${className ?? ''}
                `}
                aria-disabled={pending || success}
                color={success ? 'success' : idleColor}
                type="submit"
                disabled={disabled}
                onClick={onSubmitClick}
            >
                {renderButtonContent(label)}
            </Button>
        )
    }

    const confirmationQuestion = (confirmButton: ReactNode) => (
        <div>
            <p id={questionId}>{pickText(confirmation?.text || texts.areYouSure)}</p>
            <div className="flex justify-center gap-2 mt-4">
                <Button
                    className={confirmationButtonClassName}
                    type="button"
                    color="neutral"
                    onClick={() => setConfirmedOpen(false)}
                >
                    {texts.no}
                </Button>
                {confirmButton}
            </div>
        </div>
    )

    const confirmationTrigger = (
        <Button
            ref={confirmationTriggerRef}
            className={`
                ${submitButtonClassName}
                ${className ?? ''}
            `}
            color={color}
            type="button"
            onClick={() => setConfirmedOpen(true)}
            disabled={disabled}
            data-confirms-submit
        >
            {children}
        </Button>
    )

    // The confirmation asks a question that a successful submit has now answered - leaving it up
    // means the user has to dismiss a dialog for something that already happened.
    useEffect(() => {
        if (!success) return undefined
        const timeout = setTimeout(() => setConfirmedOpen(false), CONFIRMATION_CLOSE_DELAY)
        return () => clearTimeout(timeout)
    }, [success])

    const show = popUpContext?.show
    const remove = popUpContext?.remove
    useEffect(() => {
        if (!show || !remove || insidePopUp || !confirmedOpen) return undefined
        show(popUpKey)
        return () => remove(popUpKey)
    }, [confirmedOpen, popUpKey, insidePopUp, show, remove])

    const confirmationDialog = () => confirmedOpen && popUpContext?.keyOfCurrentNode === popUpKey
        && popUpContext.container && createPortal(
        <PopUpDialog
            triggerRef={confirmationTriggerRef}
            close={() => setConfirmedOpen(false)}
            ariaLabelledBy={questionId}
        >
            {confirmationQuestion(
                <Button
                    className={confirmationButtonClassName}
                    aria-disabled={pending || success}
                    color={success ? 'success' : 'error'}
                    type="button"
                    disabled={disabled || pending || success}
                    onClick={() => realSubmitRef.current?.click()}
                >
                    {renderButtonContent(texts.yes)}
                </Button>
            )}
        </PopUpDialog>,
        popUpContext.container
    )

    const renderButtons = () => {
        if (!confirmation?.confirm) return submitButton(children)
        if (insidePopUp) return confirmedOpen ? confirmationQuestion(submitButton(texts.yes, true)) : confirmationTrigger
        return (
            <>
                {confirmationTrigger}
                {confirmationDialog()}
                <button
                    ref={realSubmitRef}
                    type="submit"
                    disabled={disabled}
                    onClick={onSubmitClick}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="w-[0.1px] max-w-[0.1px] h-[0.1px] opacity-0 overflow-hidden absolute -z-1"
                />
            </>
        )
    }

    return (
        <div>
            {renderButtons()}

            <p className={`
                flex flex-col
                ${errorRoomClassName}
                text-error
                ${pending ? 'invisible' : ''}
            `}>
                {
                    pickText(generalErrors?.[0]?.message)
                }
            </p>
        </div>
    )
}

/** What the button shows while its form submits, in place of its text. */
function SubmitPending() {
    return (
        <div className={`
            flex justify-between px-[20px] py-px
            ${styles.loader}
        `}>
            <div></div>
            <div></div>
            <div></div>
        </div>
    )
}

/** What the button shows a moment after its form has submitted, in place of its text. */
function SubmitSucceeded() {
    return <FontAwesomeIcon icon={faCircleCheck} />
}
