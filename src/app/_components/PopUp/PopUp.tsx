'use client'

import Dialog from './Dialog'
import { useFocusWhenGone } from './focusWhenLost'
import { popUpClassNames } from './popUpClassNames'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import useSiteRouter from '@/hooks/useSiteRouter'
import useDomainContext from '@/hooks/useDomainContext'
import { appHref } from '@/lib/sites/href'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { useSearchParams } from 'next/navigation'
import { createPortal } from 'react-dom'
import { Suspense, useContext, useEffect, useState, useRef, useCallback, useEffectEvent } from 'react'
import type { ReactNode, CSSProperties, RefObject } from 'react'
import type { PopUpKeyType } from '@/contexts/PopUp'

type DialogPropTypes = {
    children: ReactNode,
    triggerRef: RefObject<HTMLButtonElement | null>,
    close: () => void,
    firstFocusRef?: RefObject<HTMLButtonElement | null>,
    modal?: boolean,
    ariaLabelledBy?: string,
}

/** The box of an open pop-up and of a question, shown through a portal where the PopUpProvider shows pop-ups. */
export function PopUpDialog({ children, triggerRef, close, firstFocusRef, modal, ariaLabelledBy }: DialogPropTypes) {
    return (
        <Dialog
            close={close}
            triggerRef={triggerRef}
            firstFocusRef={firstFocusRef}
            modal={modal}
            ariaLabelledBy={ariaLabelledBy}
            className={popUpClassNames.main}
            backdropClassName={popUpClassNames.popUp}
        >
            {/* Before what scrolls, which the browser may give the focus as the dialog opens. */}
            <button type="button" className={popUpClassNames.closeBtn} onClick={close} aria-label="Lukk">
                <FontAwesomeIcon icon={faXmark} />
            </button>
            <div className={popUpClassNames.overflow}>
                <div>{children}</div>
            </div>
        </Dialog>
    )
}

export type PropTypes = {
    children: ReactNode,
    customShowButton?: (open: () => void) => ReactNode,
    showButtonContent?: ReactNode,
    showButtonClass?: string,
    showButtonStyle?: CSSProperties,
    /** The accessible name of the button that opens the pop-up, for one that shows only an icon. */
    ariaLabel?: string,
    storeInUrl?: boolean,
    /** False where a card is paid with: the bank's own check is put in the body, which a modal dialog would cover. */
    modal?: boolean,
    popUpKey: PopUpKeyType
}

export default function PopUp({
    popUpKey,
    children,
    customShowButton,
    showButtonContent,
    showButtonClass = '',
    showButtonStyle,
    ariaLabel,
    storeInUrl = false,
    modal,
}: PropTypes) {
    const router = useSiteRouter()
    const searchParams = useSearchParams()
    // The page as the app routes it, which the router resolves for the domain the visitor is on.
    const pathName = useDomainContext().path
    const [isOpen, setIsOpen] = useState(() => storeInUrl && searchParams.get('pop-up-key') === String(popUpKey))

    const popUpContext = useContext(PopUpContext)
    const triggerRef = useRef<HTMLButtonElement>(null)
    useFocusWhenGone(triggerRef)

    if (!popUpContext) throw new Error('Trenger PopUpContext for pop-up-vinduer')

    const { show, remove, keyOfCurrentNode, container } = popUpContext

    // Another pop-up took over, or the provider cleared on navigation.
    const [prevKeyOfCurrentNode, setPrevKeyOfCurrentNode] = useState(keyOfCurrentNode)
    if (prevKeyOfCurrentNode !== keyOfCurrentNode) {
        setPrevKeyOfCurrentNode(keyOfCurrentNode)
        if (keyOfCurrentNode !== popUpKey) setIsOpen(false)
    }

    const [prevSearchParams, setPrevSearchParams] = useState(searchParams)
    if (prevSearchParams !== searchParams) {
        setPrevSearchParams(searchParams)
        if (storeInUrl && searchParams.get('pop-up-key') === String(popUpKey)) setIsOpen(true)
    }

    const handleShowOrRemove = useEffectEvent(() => {
        if (isOpen) {
            show(popUpKey)
        } else {
            remove(popUpKey)
        }
    })

    useEffect(() => {
        handleShowOrRemove()
    }, [isOpen, popUpKey])

    // The provider would otherwise still hold this pop-up as the open one when it goes away while
    // open, for example along with the thing it was deleting.
    useEffect(() => () => remove(popUpKey), [remove, popUpKey])

    const handleIsOpenChange = useEffectEvent(() => {
        if (!storeInUrl) return

        const params = new URLSearchParams(searchParams.toString())
        const keyInUrl = params.get('pop-up-key') === popUpKey

        if (isOpen) {
            // Set the pop-up key in the URL to indicate that this pop-up is open.
            // There should only be one pop-up open at a time, so we can just set it directly.
            params.set('pop-up-key', String(popUpKey))
        } else if (keyInUrl) {
            // We check if the key is our key to avoid removing another pop-up's key.
            params.delete('pop-up-key')
        }

        const newUrl = `${pathName}?${params.toString()}`
        const oldUrl = `${pathName}?${searchParams.toString()}`

        if (newUrl !== oldUrl) {
            router.replace(appHref(`${pathName}?${params.toString()}`))
        }
    })

    useEffect(() => {
        handleIsOpenChange()
    }, [isOpen])

    const handleOpening = useCallback(() => {
        setIsOpen(true)
    }, [])

    const handleClosing = useCallback(() => {
        setIsOpen(false)
    }, [])

    return <>{
        customShowButton ? (
            customShowButton(handleOpening)
        ) : (
            <button
                ref={triggerRef}
                className={`
                    hover:cursor-pointer
                    [&>svg]:size-full
                    ${showButtonClass}
                `}
                style={showButtonStyle}
                aria-label={ariaLabel}
                title={ariaLabel}
                onClick={handleOpening}
            >
                {showButtonContent}
            </button>
        )
    }{
        isOpen && keyOfCurrentNode === popUpKey && container && createPortal(
            // Content that loads lazily would otherwise suspend past the pop-up, and the page around it with it.
            <Suspense fallback={null}>
                <PopUpDialog triggerRef={triggerRef} close={handleClosing} modal={modal}>
                    <InsidePopUpContext.Provider value={popUpKey}>{children}</InsidePopUpContext.Provider>
                </PopUpDialog>
            </Suspense>,
            container
        )
    }</>
}
