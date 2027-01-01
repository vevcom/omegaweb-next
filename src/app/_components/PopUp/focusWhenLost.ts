import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'

/**
 * Gives the focus to the first of `places` that is still there, or else to the main content of the page, when nothing
 * has it: what had it, or would have been given it back, is gone.
 */
export function focusWhenLost(places: Element[]) {
    // What React takes away along with a dialog is still there while the dialog closes.
    queueMicrotask(() => {
        for (const place of [...places, ...Array.from(document.getElementsByTagName('main'))]) {
            if (hasFocus()) return
            if (place.isConnected && place instanceof HTMLElement) giveFocusTo(place)
        }
    })
}

/**
 * What is nearest an element, to be asked for while it is there: what stands right after it and right before it, then
 * what it stands in, and the same of that, outwards. For a button in a row it holds the next row, the one before and
 * the list, in that order.
 */
export function placesAround(element: Element): Element[] {
    const { nextElementSibling, previousElementSibling, parentElement } = element
    if (!parentElement || element === document.body) return []
    const nearest = [nextElementSibling, previousElementSibling, parentElement].filter(place => place !== null)
    return [...nearest.filter(place => place !== document.body), ...placesAround(parentElement)]
}

/** For the button that opens a dialog, which has the focus again once that is closed, and may then be taken away. */
export function useFocusWhenGone(buttonRef: RefObject<HTMLButtonElement | null>) {
    useLayoutEffect(() => {
        const button = buttonRef.current
        return () => {
            if (button && document.activeElement === button) focusWhenLost(placesAround(button))
        }
    }, [buttonRef])
}

export function hasFocus() {
    return document.activeElement !== null && document.activeElement !== document.body
}

/** What is no control takes the focus only while it has it, and is not marked as a control is. */
function giveFocusTo(place: HTMLElement) {
    const isControl = place.tabIndex >= 0
    const hadTabIndex = place.hasAttribute('tabindex')
    const { outline } = place.style
    if (!isControl) {
        if (!hadTabIndex) place.tabIndex = -1
        place.style.outline = 'none'
        place.addEventListener('blur', putBack)
    }
    place.focus({ preventScroll: true })
    if (!isControl) putBack()

    function putBack() {
        // It still has the focus when the whole window loses it.
        if (document.activeElement === place) return
        if (!hadTabIndex) place.removeAttribute('tabindex')
        place.style.outline = outline
        place.removeEventListener('blur', putBack)
    }
}
