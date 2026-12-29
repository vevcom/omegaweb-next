import { SUCCESS_FEEDBACK_TIME } from './constants'
import { OverlayPopUpContext } from './EditMode'
import { useMoveAfterSave } from './useMoveAfterSave'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import useDomainContext from '@/hooks/useDomainContext'
import useSiteRouter from '@/hooks/useSiteRouter'
import { startTransition, useContext, useEffect, useRef, useState } from 'react'
import type { FormStore } from './formStore'
import type { PopUpKeyType } from '@/contexts/PopUp'
import type { AppHref } from '@/lib/sites/href'

const POP_UP_CLOSE_TIME = 2000

/**
 * What a form does after its save: refreshes its page, closes its pop-up, takes its check mark away and moves to another
 * page, each in its time. `leaving` is from a success until the page or the pop-up the form stands in is gone.
 */
export function useAfterSave({ store, closePopUpOnSuccess, closePopUpDelayMs, refreshIfAsked, refreshWhenGone }: {
    store: FormStore,
    /** The key of the pop-up to close, or true for the one the form stands in. */
    closePopUpOnSuccess: PopUpKeyType | boolean | undefined,
    closePopUpDelayMs: number | undefined,
    /** Left out when the form is not to refresh its page. */
    refreshIfAsked: (() => void) | undefined,
    /** The refresh of a form that is taken away. The same function at every render. */
    refreshWhenGone: () => void,
}) {
    const { push } = useSiteRouter()
    const { path } = useDomainContext()
    const popUp = useContext(PopUpContext)
    const overlayPopUp = useContext(OverlayPopUpContext)
    const insidePopUp = useContext(InsidePopUpContext)
    const closesPopUp = keyToClose(closePopUpOnSuccess ?? overlayPopUp, insidePopUp)
    const [leaving, setLeaving] = useState(false)
    const moving = useMoveAfterSave(store)
    // What is still to happen after the last save, each in place of what the save before it left. It belongs to this
    // form, and a pop-up may be opened again before it has.
    const refreshOwed = useRef(false)
    const closing = useRef<Timer>(undefined)
    const clearing = useRef<Timer>(undefined)
    const gone = useRef(false)
    useEffect(() => {
        gone.current = false
        return () => {
            gone.current = true
            clearTimeout(closing.current)
            clearTimeout(clearing.current)
            // A pop-up closed by hand before its form's refresh was due still gets it.
            if (refreshOwed.current) refreshWhenGone()
        }
    }, [refreshWhenGone])

    return { leaving, succeeded, refused: moving.refused }

    /** `whenShown` runs when the form is not to leave the page: at once when it stays, and with its move when it has one. */
    function succeeded(navigateTo: AppHref | null, whenShown: () => void) {
        // A save may move the page it is on, so the page is refreshed with the push away from it and not before.
        const leavesPage = navigateTo !== null && !samePage(navigateTo, path)
        // A pop-up given a time of its own is there to be read, and a form that takes no input cannot be copied from.
        const closesSoon = closesPopUp !== null && closePopUpDelayMs === undefined
        setLeaving(leavesPage || closesSoon)
        if (!leavesPage) whenShown()
        // The pop-up of a form that is gone is closed already, or holds something else by now.
        if (closesPopUp === null || gone.current) {
            if (!leavesPage) refreshIfAsked?.()
        } else {
            // A refresh may take the form away, and with it the check mark and the focus, so in a
            // pop-up it waits for the close. It is no longer owed by then, so the unmount adds none.
            refreshOwed.current = refreshIfAsked !== undefined && !leavesPage
            // A success before the pop-up has closed gives it the whole delay again.
            clearTimeout(closing.current)
            closing.current = setTimeout(() => {
                // A save made since closes the pop-up itself once it succeeds, and shows its refusal in it.
                if (store.submitState() === 'pending') return
                refreshOwed.current = false
                if (!leavesPage) {
                    refreshIfAsked?.()
                    setLeaving(false)
                }
                popUp?.remove(closesPopUp)
            }, closePopUpDelayMs ?? POP_UP_CLOSE_TIME)
        }
        clearTimeout(clearing.current)
        clearing.current = setTimeout(store.clearSuccess, SUCCESS_FEEDBACK_TIME)
        moving.succeeded(navigateTo === null ? undefined : {
            // In one transition, so a form that is still there on the new page is open once that is in place.
            move: () => startTransition(() => {
                // The refresh also empties the router's cache, so back does not bring the page as it was.
                if (leavesPage) refreshIfAsked?.()
                push(navigateTo)
                setLeaving(false)
                whenShown()
            }),
            // The reader may have left the page of a form that is gone, and is not taken back to it.
            isWantedLate: () => leavesPage || !gone.current,
        })
    }
}

function keyToClose(asked: PopUpKeyType | boolean | null, insidePopUp: PopUpKeyType | null) {
    if (asked === true) return insidePopUp
    return asked === false ? null : asked
}

type Timer = ReturnType<typeof setTimeout> | undefined

function samePage(href: string, other: string) {
    return pathnameOf(href) === pathnameOf(other)
}

/** With every escape in one case: a browser keeps an address as it was typed, `%c3%a5` or `%C3%A5`. */
function pathnameOf(href: string) {
    return new URL(href, 'http://page').pathname.replace(/%[0-9a-f]{2}/gi, escape => escape.toUpperCase())
}
