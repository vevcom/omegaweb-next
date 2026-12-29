'use client'
import styles from './FollowedLinkBar.module.scss'
import { useLinkStatus } from 'next/link'
import { createPortal } from 'react-dom'

/**
 * The bar across the top of the page while the link it is rendered inside is being followed. Its style
 * holds it back for a moment, so a page that is there at once never flashes it.
 *
 * It stands in the body, out of reach of the link's box, overflow and transforms. A click still bubbles
 * through a portal to the link, so the bar takes none. As a popover it lies above an open dialog too.
 */
export default function FollowedLinkBar() {
    const { pending } = useLinkStatus()
    if (!pending) return null
    return createPortal(
        <div
            aria-hidden
            popover="manual"
            ref={showOnTop}
            className={`
                fixed inset-x-0 top-[env(safe-area-inset-top)] z-300 w-auto h-[3px] bg-primary pointer-events-none
                ${styles.bar}
            `}
        />,
        document.body
    )
}

function showOnTop(bar: HTMLElement | null) {
    // Safari has popovers from version 17. Before it the bar shows where it stands in the page.
    bar?.showPopover?.()
}
