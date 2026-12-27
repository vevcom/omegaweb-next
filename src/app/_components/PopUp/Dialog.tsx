'use client'

import { focusAfterPress } from './focusAfterPress'
import { focusLastIn } from './focusLastIn'
import { preventClickOfTap } from './preventClickOfTap'
import useClickOutsideRef from '@/hooks/useClickOutsideRef'
import useKeyPress from '@/hooks/useKeyPress'
import { useCallback, useEffect, useRef } from 'react'
import type { ReactNode, RefObject } from 'react'

type PropTypes = {
    children: ReactNode,
    /** Called by Escape and by a press outside the dialog. */
    close: () => void,
    /** The button that closes the dialog, first in it, which has the focus as it opens. */
    closeButtonRef: RefObject<HTMLButtonElement | null>,
    /** What opened the dialog, when it is known, and otherwise what had the focus is taken to be it. */
    triggerRef: RefObject<HTMLButtonElement | null>,
    ariaLabelledBy?: string,
    className: string,
    backdropClassName: string,
}

/**
 * What stands in front of the page until it is closed. It mounts when it opens and unmounts when it closes, which is
 * when the focus is moved into it and given back to whatever opened it.
 */
export default function Dialog({
    children,
    close,
    closeButtonRef,
    triggerRef,
    ariaLabelledBy,
    className,
    backdropClassName,
}: PropTypes) {
    const closedByPress = useRef(false)
    const dialogRef = useClickOutsideRef(useCallback(event => {
        preventClickOfTap(event)
        closedByPress.current = true
        close()
    }, [close]))
    useKeyPress('Escape', close)

    useEffect(() => {
        // Safari does not focus a button when it is clicked, so the dialog's own trigger is preferred.
        const returnFocusTo = triggerRef.current
            ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
        closeButtonRef.current?.focus({ preventScroll: true })
        return () => {
            returnFocusTo?.focus({ preventScroll: true })
            // The browser takes the focus to what is pressed only after the press has closed the dialog.
            if (closedByPress.current) focusAfterPress(returnFocusTo)
        }
    }, [closeButtonRef, triggerRef])

    return (
        <div className={backdropClassName}>
            {/*
              * Tab leaves the dialog only by the empty elements before and after it, which send the focus round
              * to its other end. One who comes from outside the dialog starts at its first control.
              */}
            <div
                tabIndex={0}
                aria-hidden
                onFocus={({ relatedTarget }) => (
                    dialogRef.current?.contains(relatedTarget)
                        ? focusLastIn(dialogRef.current)
                        : closeButtonRef.current?.focus()
                )}
            />
            {/*
              * Escape closes every dialog through the window. Stopping it here, where it passes on its way
              * there, closes only the innermost one the focus is in. The dialog takes focus itself, so a
              * click on its text keeps the focus inside.
              */}
            <div
                className={className}
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={ariaLabelledBy}
                tabIndex={-1}
                onKeyUp={event => {
                    if (event.key !== 'Escape') return
                    event.stopPropagation()
                    close()
                }}
            >
                {children}
            </div>
            <div tabIndex={0} aria-hidden onFocus={() => closeButtonRef.current?.focus()} />
        </div>
    )
}
