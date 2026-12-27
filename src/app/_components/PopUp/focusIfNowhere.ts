/** Focuses an element unless the user has moved the focus somewhere else already. */
export function focusIfNowhere(element: HTMLElement | null) {
    if (element && element.ownerDocument.activeElement === element.ownerDocument.body) {
        element.focus({ preventScroll: true })
    }
}
