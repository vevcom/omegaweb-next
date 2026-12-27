/**
 * Keeps the tap that begins with this press, if it is one, from ending in a click, which would land on what lay beneath
 * what the press closes. The touch ends where it began, also when that has left the document with what was closed, so
 * nothing above it hears the end.
 */
export function preventClickOfTap({ type, target }: Event) {
    if (type !== 'touchstart') return
    const preventClick = (event: Event) => {
        if (event.cancelable) event.preventDefault()
    }
    target?.addEventListener('touchend', preventClick, { once: true })
    // One that is cancelled has no end, and the next tap there is another.
    target?.addEventListener('touchcancel', () => target.removeEventListener('touchend', preventClick), { once: true })
}
