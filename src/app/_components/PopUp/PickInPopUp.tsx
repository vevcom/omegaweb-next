'use client'
import PopUp from './PopUp'
import { texts } from './texts'
import Button from '@/components/UI/Button'
import { PopUpContext } from '@/contexts/PopUp'
import { useContext, useId } from 'react'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'

/**
 * The buttons beside a value that is picked: one that opens what may be picked in a pop-up, which is given what
 * closes it, for whoever may pick, and one that takes away what is picked, when something is.
 */
export default function PickInPopUp({ mayPick = true, buttonText, onRemove, children }: {
    mayPick?: boolean,
    buttonText: LanguageText,
    onRemove: (() => void) | null,
    children: (close: () => void) => ReactNode,
}) {
    const popUpKey = useId()
    const popUp = useContext(PopUpContext)

    return <div className="flex gap-4">
        {mayPick && <PopUp
            popUpKey={popUpKey}
            customShowButton={open => <Button type="button" variant="text" onClick={open}>{buttonText}</Button>}
        >
            {children(() => popUp?.remove(popUpKey))}
        </PopUp>}
        {onRemove && <Button type="button" variant="text" onClick={onRemove}>{texts.remove}</Button>}
    </div>
}
