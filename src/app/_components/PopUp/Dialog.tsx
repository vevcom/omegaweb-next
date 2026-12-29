'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'

type PropTypes = {
    children: ReactNode,
    /** Called by Escape and by a press outside the box. */
    close: () => void,
    /** The button that opened the dialog, for one that may be opened without the button having the focus. */
    triggerRef?: RefObject<HTMLButtonElement | null>,
    /** What has the focus first, for a dialog where that is not its first control. */
    firstFocusRef?: RefObject<HTMLButtonElement | null>,
    /** False leaves the rest of the page within reach. */
    modal?: boolean,
    ariaLabelledBy?: string,
    /** The box the content is in. */
    className: string,
    /** What covers the page around the box. */
    backdropClassName: string,
}

/**
 * What stands in front of the page until it is closed: it mounts when it opens and unmounts when it closes. For a
 * modal one the browser keeps the focus inside it, gives it back afterwards, and lets nothing outside be reached.
 */
export default function Dialog({
    children,
    close,
    triggerRef,
    firstFocusRef,
    modal = true,
    ariaLabelledBy,
    className,
    backdropClassName,
}: PropTypes) {
    const dialogRef = useRef<HTMLDialogElement>(null)
    const pressBeganOutside = useRef(false)

    useLayoutEffect(() => {
        const dialog = dialogRef.current
        // The browser gives the focus back to what has it now, and Safari does not focus a button when it is clicked.
        triggerRef?.current?.focus({ preventScroll: true })
        if (modal) dialog?.showModal()
        else dialog?.show()
        firstFocusRef?.current?.focus()
        return () => {
            // From one that is not modal, the browser gives the focus back only if it is inside.
            if (!modal) dialog?.focus()
            dialog?.close()
        }
    }, [triggerRef, firstFocusRef, modal])

    // The browser lets Escape close a modal dialog alone, and of those the innermost.
    const closeByEscape = useEffectEvent((event: KeyboardEvent) => {
        if (event.key === 'Escape' && !document.querySelector('dialog:modal')) close()
    })
    useEffect(() => {
        if (modal) return undefined
        const listener = (event: KeyboardEvent) => closeByEscape(event)
        window.addEventListener('keydown', listener)
        return () => window.removeEventListener('keydown', listener)
    }, [modal])

    return (
        <dialog
            ref={dialogRef}
            className={`
                fixed inset-0 z-8 max-w-none max-h-none overflow-visible text-inherit
                backdrop:bg-transparent
                ${backdropClassName}
            `}
            aria-labelledby={ariaLabelledBy}
            // Keeps the focus in it when its text is pressed, as a modal one does by itself.
            tabIndex={modal ? undefined : -1}
            onCancel={event => {
                // A file input inside tells of a cancelled choice by an event of the same name.
                if (event.target !== event.currentTarget) return
                event.preventDefault()
                close()
            }}
            // The dialog covers the page, so what is pressed outside the box is the dialog itself. So is a press that
            // begins inside the box and ends outside it, as when text is marked.
            onPointerDown={event => {
                pressBeganOutside.current = event.target === event.currentTarget
            }}
            onClick={event => {
                if (pressBeganOutside.current && event.target === event.currentTarget) close()
            }}
        >
            <div className={className}>{children}</div>
        </dialog>
    )
}
