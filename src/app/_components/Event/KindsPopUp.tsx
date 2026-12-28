'use client'
import KindLinks from './KindLinks'
import { FilterHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import { PopUpContext } from '@/contexts/PopUp'
import { useContext, useEffect } from 'react'
import type { KindChoice } from './KindLinks'

const popUpKey = 'EventKindsPopUp'

/** The kinds of a list of events on a phone, behind a button that says which are picked. */
export default function KindsPopUp({ choices, pickedText }: { choices: KindChoice[], pickedText: string }) {
    const removePopUp = useContext(PopUpContext)?.remove

    // A pick changes only the query of the page, which closes no pop-up by itself. The pop-up stays until the
    // new page is there, since the link in it shows that it is being followed.
    useEffect(() => removePopUp?.(popUpKey), [removePopUp, pickedText])

    return <FilterHeaderItemPopUp
        popUpKey={popUpKey}
        ariaLabel={`Type arrangement: ${pickedText}`}
        label={pickedText}
        showButtonClass="
            max-w-[calc(100svw-3rem)]
            [&>span]:truncate
            mobile:hidden
        "
    >
        <h1>Type arrangement</h1>
        <div className="
            mt-4
            [&_nav]:flex-col [&_nav]:items-stretch
            [&_a]:py-3
        ">
            <KindLinks choices={choices} onLedNowhere={() => removePopUp?.(popUpKey)} />
        </div>
    </FilterHeaderItemPopUp>
}
