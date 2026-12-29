import { samePathValue } from './paths'
import { useEffect, useState } from 'react'
import type { FormValues } from './formStore'
import type { TransitionStartFunction } from 'react'

/** The last save of each target from a form with a save bar, which outlasts the form, as when its pop-up is closed. */
export type LastSaves = Map<string, LastSave>

/** `over` is resolved by `end`, once a page read again has what was saved, or the save is refused. */
type LastSave = { startedFrom: FormValues | undefined, over: Promise<void>, end: () => void }

/**
 * Whether a form with a save bar was mounted while an earlier form of the same target was saving, `awaited`, which it is
 * until that save is over and the page has been read again. `begin` remembers a save of its own for the form after it.
 */
export function useSaveBefore({ lastSaves, saveBar, target, defaultValues, startRefresh, refresh }: {
    lastSaves: LastSaves,
    saveBar: boolean | undefined,
    target: string,
    defaultValues: FormValues | undefined,
    startRefresh: TransitionStartFunction,
    /** The same function at every render. */
    refresh: () => void,
}) {
    // The save of an earlier form of the same target, given the same defaults, so this one is of the page before it.
    const [awaited, setAwaited] = useState(() => {
        const lastSave = saveBar ? lastSaves.get(target) : undefined
        return samePathValue(lastSave?.startedFrom, defaultValues) ? lastSave : undefined
    })
    useEffect(() => {
        if (!awaited) return undefined
        let gone = false
        void awaited.over.then(() => {
            if (gone) return
            startRefresh(() => {
                refresh()
                setAwaited(undefined)
            })
        })
        return () => {
            gone = true
        }
    }, [awaited, startRefresh, refresh])

    return { awaited: awaited !== undefined, begin }

    function begin() {
        const ownSave = saveFrom(defaultValues)
        lastSaves.set(target, ownSave)
        return {
            end: ownSave.end,
            refused: () => {
                if (lastSaves.get(target) === ownSave) lastSaves.delete(target)
                ownSave.end()
            },
        }
    }
}

function saveFrom(startedFrom: FormValues | undefined): LastSave {
    let end: () => void = () => undefined
    const over = new Promise<void>(resolve => {
        end = resolve
    })
    return { startedFrom, over, end }
}
