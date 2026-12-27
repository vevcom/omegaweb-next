import ConfirmedSubmit from './ConfirmedSubmit'
import SubmitButtonContent from './SubmitButtonContent'
import { questionOf } from './questionOf'
import Button from '@/components/UI/Button'
import { errorRoomClassName } from '@/components/Form/constants'
import { useFormStatus } from 'react-dom'
import type { Confirmation } from './ConfirmedSubmit'
import type { ErrorMessage } from '@/services/error'
import type { ReactNode } from 'react'
import type { PropTypes as ButtonPropTypes } from '@/components/UI/Button'

export type Colors = ButtonPropTypes['color']

export default function SubmitButton({
    children,
    generalErrors,
    success,
    takesPress = !success,
    color,
    confirmation,
    className,
    pending,
    disabled,
    onSubmitClick,
}: {
    children: ReactNode,
    generalErrors?: ErrorMessage[],
    success: boolean,
    /** Whether a press is taken while the success shows, as when something was typed since. */
    takesPress?: boolean,
    color: Colors,
    confirmation?: Confirmation,
    className?: string,
    pending?: boolean,
    disabled?: boolean,
    /** Run by the click that submits, before the form does, and not by the one that opens the confirmation. */
    onSubmitClick?: () => void,
}) {
    const formStatus = useFormStatus()
    pending ??= formStatus.pending
    const question = questionOf(confirmation)

    const buttonClassName = `
        w-40 m-0 transition-colors duration-300 ease-in-out
        ${className ?? ''}
    `

    return (
        <div>
            {question !== undefined ? (
                <ConfirmedSubmit
                    text={question}
                    pending={pending}
                    success={success}
                    takesPress={takesPress}
                    disabled={disabled}
                    onSubmitClick={onSubmitClick}
                    askingButton={asking => (
                        <Button {...asking} className={buttonClassName} color={color}>{children}</Button>
                    )}
                />
            ) : (
                <Button
                    className={buttonClassName}
                    aria-disabled={pending || !takesPress}
                    color={success ? 'success' : color}
                    type="submit"
                    disabled={disabled}
                    onClick={onSubmitClick}
                >
                    <SubmitButtonContent pending={pending} success={success}>{children}</SubmitButtonContent>
                </Button>
            )}

            <p role="alert" className={`
                flex flex-col
                ${errorRoomClassName}
                text-error
                ${pending ? 'invisible' : ''}
            `}>
                {
                    generalErrors?.[0]?.message
                }
            </p>
        </div>
    )
}
