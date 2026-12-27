import { focusIfNowhere } from './focusIfNowhere'

/**
 * Focuses an element at the end of the press under way, unless the press gave the focus to something else. The browser
 * moves the focus as the mouse goes down, and a tap is told as a mouse only once the finger is lifted.
 */
export function focusAfterPress(element: HTMLElement | null) {
    document.addEventListener('mouseup', giveFocus)
    // A press that ends without it, such as a swipe, is over when the next one begins.
    document.addEventListener('pointerdown', stop)

    function giveFocus() {
        stop()
        focusIfNowhere(element)
    }
    function stop() {
        document.removeEventListener('mouseup', giveFocus)
        document.removeEventListener('pointerdown', stop)
    }
}
