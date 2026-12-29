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

/** What follows a save. A refresh may take the form away, so it waits for whatever else does. */
export type AfterSave = {
    refresh: 'NEVER' | 'AT_ONCE' | 'AS_POP_UP_CLOSES' | 'WITH_THE_MOVE',
    closes: { popUp: PopUpKeyType, afterMs: number } | null,
    moves: { to: AppHref, leavesPage: boolean } | null,
    /** False when what is typed from now on would be lost with the form. */
    takesInput: boolean,
}

export function afterSaveOf({ refreshOnSuccess, popUpToClose, popUpDelayMs, formIsGone, navigateTo, path }: {
    refreshOnSuccess: boolean,
    popUpToClose: PopUpKeyType | null,
    /** Given to a pop-up that is there to be read, so its form can still be copied from. */
    popUpDelayMs: number | undefined,
    /** The pop-up of a form that is gone is closed already, or holds something else by now. */
    formIsGone: boolean,
    navigateTo: AppHref | null,
    path: string,
}): AfterSave {
    const closes = popUpToClose === null || formIsGone
        ? null
        : { popUp: popUpToClose, afterMs: popUpDelayMs ?? POP_UP_CLOSE_TIME }
    const moves = navigateTo === null ? null : { to: navigateTo, leavesPage: !samePage(navigateTo, path) }
    const leavesPage = moves?.leavesPage ?? false
    const closesSoon = popUpToClose !== null && popUpDelayMs === undefined
    return {
        refresh: refreshOnSuccess ? refreshWith({ leavesPage, closesPopUp: closes !== null }) : 'NEVER',
        closes,
        moves,
        takesInput: !leavesPage && !closesSoon,
    }
}

/**
 * Carries out what follows a form's save, each part in its time. `leaving` is from a success until the page or the
 * pop-up the form stands in is gone.
 */
export function useAfterSave({
    store, closePopUpOnSuccess, closePopUpDelayMs, refreshOnSuccess, refresh, refreshWhenGone,
}: {
    store: FormStore,
    /** The key of the pop-up to close, or true for the one the form stands in. */
    closePopUpOnSuccess: PopUpKeyType | boolean | undefined,
    closePopUpDelayMs: number | undefined,
    refreshOnSuccess: boolean,
    refresh: () => void,
    /** The refresh of a form that is taken away. The same function at every render. */
    refreshWhenGone: () => void,
}) {
    const { push } = useSiteRouter()
    const { path } = useDomainContext()
    const popUps = useContext(PopUpContext)
    const overlayPopUp = useContext(OverlayPopUpContext)
    const insidePopUp = useContext(InsidePopUpContext)
    const popUpToClose = keyToClose(closePopUpOnSuccess ?? overlayPopUp, insidePopUp)
    const [leaving, setLeaving] = useState(false)
    const moving = useMoveAfterSave(store)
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
        follow(afterSaveOf({
            refreshOnSuccess,
            popUpToClose,
            popUpDelayMs: closePopUpDelayMs,
            formIsGone: gone.current,
            navigateTo,
            path,
        }), whenShown)
    }

    /** Each part takes the place of what the save before left of it. */
    function follow({ refresh: refreshWhen, closes, moves, takesInput }: AfterSave, whenShown: () => void) {
        const leavesPage = moves?.leavesPage ?? false
        setLeaving(!takesInput)
        if (!leavesPage) whenShown()
        if (refreshWhen === 'AT_ONCE') refresh()

        if (closes) {
            refreshOwed.current = refreshWhen === 'AS_POP_UP_CLOSES'
            clearTimeout(closing.current)
            closing.current = setTimeout(() => {
                // A save made since closes the pop-up itself once it succeeds, and shows its refusal in it.
                if (store.submitState() === 'pending') return
                refreshOwed.current = false
                if (refreshWhen === 'AS_POP_UP_CLOSES') refresh()
                if (!leavesPage) setLeaving(false)
                popUps?.remove(closes.popUp)
            }, closes.afterMs)
        }

        clearTimeout(clearing.current)
        clearing.current = setTimeout(store.clearSuccess, SUCCESS_FEEDBACK_TIME)

        moving.succeeded(moves === null ? undefined : {
            // In one transition, so a form that is still there on the new page is open once that is in place.
            move: () => startTransition(() => {
                // The refresh also empties the router's cache, so back does not bring the page as it was.
                if (refreshWhen === 'WITH_THE_MOVE') refresh()
                push(moves.to)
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

function refreshWith({ leavesPage, closesPopUp }: { leavesPage: boolean, closesPopUp: boolean }) {
    if (leavesPage) return 'WITH_THE_MOVE'
    return closesPopUp ? 'AS_POP_UP_CLOSES' : 'AT_ONCE'
}

function samePage(href: string, other: string) {
    return pathnameOf(href) === pathnameOf(other)
}

/** With every escape in one case: a browser keeps an address as it was typed, `%c3%a5` or `%C3%A5`. */
function pathnameOf(href: string) {
    return new URL(href, 'http://page').pathname.replace(/%[0-9a-f]{2}/gi, escape => escape.toUpperCase())
}
