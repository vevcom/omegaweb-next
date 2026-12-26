import { useTransition } from 'react'
import type { MouseEvent } from 'react'

/**
 * Closes what holds a link, such as a menu, when the page the link leads to is there. A link taken away by
 * its own click takes its bar, `FollowedLinkBar`, with it. `closeWithPage` is the `onClick` of the link, or
 * of what stands around it, and `closing` is true while the page is on its way.
 *
 * The router changes the page in a transition, and React shows the transitions of one click together.
 * React does not promise that: should it stop, what holds the link closes on the click, with no bar.
 * Where the router has nothing to wait for, as for a link the browser follows, it closes at once, or with
 * the page of another of its links that is on its way. A link to the page one is on, which the router
 * reads again, always closes it at once.
 */
export default function useCloseWithPage(close: () => void) {
    const [closing, startClosing] = useTransition()
    const closeWithPage = (event: MouseEvent) => {
        if (isLinkToThisPage(event.target)) close()
        else startClosing(close)
    }
    return { closing, closeWithPage }
}

function isLinkToThisPage(target: EventTarget) {
    const link = target instanceof Element ? target.closest('a') : null
    return link !== null && withoutHash(link.href) === withoutHash(window.location.href)
}

function withoutHash(url: string) {
    return url.split('#')[0]
}
