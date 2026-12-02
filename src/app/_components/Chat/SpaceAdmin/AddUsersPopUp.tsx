'use client'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import type { ReactNode } from 'react'
import type { PopUpKeyType } from '@/contexts/PopUp'

type PropTypes = {
    popUpKey: PopUpKeyType,
    buttonText: string,
    whoCanBeAdded?: string,
    /** The form that adds users, which picks them in a field of the `users` kind. */
    children: ReactNode,
}

/** A pop-up with the form that adds users. */
export default function AddUsersPopUp({ popUpKey, buttonText, whoCanBeAdded, children }: PropTypes) {
    return (
        <PopUp
            popUpKey={popUpKey}
            showButtonClass={buttonClassName({ color: 'neutral', size: 's', className: 'self-start' })}
            showButtonContent={<>{buttonText}</>}
        >
            <div className="flex flex-col gap-2 min-w-[min(80vw,700px)]">
                {whoCanBeAdded && <p className="text-base-content/80 text-s">{whoCanBeAdded}</p>}
                {children}
            </div>
        </PopUp>
    )
}
