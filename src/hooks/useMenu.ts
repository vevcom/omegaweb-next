import useClickOutsideRef from '@/hooks/useClickOutsideRef'
import useCloseWithPage from '@/hooks/useCloseWithPage'
import useKeyPress from '@/hooks/useKeyPress'
import useOnNavigation from '@/hooks/useOnNavigation'
import { useRef, useState } from 'react'
import type { FocusEvent } from 'react'

/**
 * The state of a menu opened by a toggle button. The menu closes on navigation, on a click outside `ref`,
 * and on Escape, which gives focus back to the toggle. A menu that takes its links away when it closes has
 * them in an element with `closeWithPage` as its `onClick`; one that keeps them mounted, as `SlideInMenu`,
 * may `close` on the click. Focus leaving it closes it only where `closeWhenFocusLeaves` is its `onBlur`.
 * @param openOnArrival - Whether the menu is open when the visitor arrives at the current page.
 */
export default function useMenu(openOnArrival = false) {
    const [open, setOpen] = useState(openOnArrival)
    const close = () => setOpen(false)
    const { closeWithPage } = useCloseWithPage(close)
    // Not `previous => !previous`, which React would run again on top of a close that waited for a page.
    const toggle = () => setOpen(!open)
    const toggleRef = useRef<HTMLButtonElement>(null)
    useOnNavigation(() => setOpen(openOnArrival))
    useKeyPress('Escape', () => {
        if (!open) return
        close()
        toggleRef.current?.focus()
    })
    const ref = useClickOutsideRef(close)

    // Safari does not focus a link that is clicked, so only a focus that lands somewhere else closes the menu.
    const closeWhenFocusLeaves = (event: FocusEvent<HTMLDivElement>) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
    }

    return { open, toggle, close, closeWithPage, ref, toggleRef, closeWhenFocusLeaves }
}
