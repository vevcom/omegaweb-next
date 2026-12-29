import styles from './SubmitButton.module.scss'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'

/** What a button that submits shows: its text, or in its place that its form submits or has submitted. */
export default function SubmitButtonContent({ pending, success, children }: {
    pending?: boolean,
    success: boolean,
    children: ReactNode,
}) {
    if (pending) return <SubmitPending />
    if (success) return <SubmitSucceeded />
    return children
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
