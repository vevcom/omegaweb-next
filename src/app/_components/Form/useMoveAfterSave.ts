import { SUCCESS_FEEDBACK_TIME } from './constants'
import { useRef } from 'react'
import type { FormStore } from './formStore'

/**
 * The move to where a save goes, made once its check mark has been shown. It is not taken back when the form is gone, as
 * it is when its pop-up closes or its page is refreshed away.
 */
export function useMoveAfterSave(store: FormStore) {
    const going = useRef<ReturnType<typeof setTimeout>>(undefined)
    const heldBack = useRef<() => void>(undefined)

    return { succeeded, refused }

    /** A save has succeeded, and goes nowhere when it is given no move. */
    function succeeded(next: Move | undefined) {
        // Where the save before goes may be gone with this one, such as an address with the old name in it.
        clearTimeout(going.current)
        heldBack.current = undefined
        if (!next) return
        going.current = setTimeout(() => {
            // A save made since goes where it says itself once it succeeds, and leaves this move to make if refused.
            if (store.submitState() !== 'pending') next.move()
            else {
                heldBack.current = () => {
                    if (next.isWantedLate()) next.move()
                }
            }
        }, SUCCESS_FEEDBACK_TIME)
    }

    /** A save was refused, so the move it held back is made. */
    function refused() {
        heldBack.current?.()
        heldBack.current = undefined
    }
}

type Move = {
    move: () => void,
    /** Asked when the move was held back by a later save, as that one is refused. */
    isWantedLate: () => boolean,
}
