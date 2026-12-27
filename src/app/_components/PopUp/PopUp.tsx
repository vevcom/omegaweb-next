'use client'

import { focusAfterPress } from './focusAfterPress'
import { focusLastIn } from './focusLastIn'
import { popUpClassNames } from './popUpClassNames'
import useKeyPress from '@/hooks/useKeyPress'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import useClickOutsideRef from '@/hooks/useClickOutsideRef'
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
    ariaLabelledBy?: string,
}

/**
 * An open pop-up, shown through a portal where the PopUpProvider shows pop-ups. It mounts when the
 * pop-up opens and unmounts when it closes, which is when focus is moved into it and given back to
 * whatever opened it.
 */
export function PopUpDialog({ children, triggerRef, close, ariaLabelledBy }: DialogPropTypes) {
    const closeButtonRef = useRef<HTMLButtonElement>(null)
    const closedByPress = useRef(false)
    const mainRef = useClickOutsideRef(useCallback(event => {
        if (event.type === 'touchstart') preventClickOfTap(event.target)
        closedByPress.current = true
        close()
    }, [close]))
    useKeyPress('Escape', close)

    useEffect(() => {
        // Safari does not focus a button when it is clicked, so the pop-up's own trigger is preferred.
        const returnFocusTo = triggerRef.current
            ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
        closeButtonRef.current?.focus({ preventScroll: true })
        return () => {
            returnFocusTo?.focus({ preventScroll: true })
            // The browser takes the focus to what is pressed only after the press has closed the pop-up.
            if (closedByPress.current) focusAfterPress(returnFocusTo)
        }
    }, [triggerRef])

    return (
        <div className={popUpClassNames.popUp}>
            {/*
              * Tab leaves the dialog only by the empty elements before and after it, which send the focus round
              * to its other end. One who comes from outside the dialog starts at its first control.
              */}
            <div
                tabIndex={0}
                aria-hidden
                onFocus={({ relatedTarget }) => (
                    mainRef.current?.contains(relatedTarget)
                        ? focusLastIn(mainRef.current)
                        : closeButtonRef.current?.focus()
                )}
            />
            {/*
              * Escape closes every pop-up through the window. Stopping it here, where it passes on its way
              * there, closes only the innermost pop-up the focus is in. The dialog takes focus itself, so
              * a click on its text keeps the focus inside.
              */}
            <div
                className={popUpClassNames.main}
                ref={mainRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={ariaLabelledBy}
                tabIndex={-1}
                onKeyUp={event => {
                    if (event.key !== 'Escape') return
                    event.stopPropagation()
                    close()
                }}
            >
                <div className={popUpClassNames.overflow}>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        className={popUpClassNames.closeBtn}
                        onClick={close}
                        aria-label="Lukk"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                    <div>
                        <InsidePopUpContext.Provider value={true}>
                            { children }
                        </InsidePopUpContext.Provider>
                    </div>
                </div>
            </div>
            <div tabIndex={0} aria-hidden onFocus={() => closeButtonRef.current?.focus()} />
        </div>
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
    popUpKey: PopUpKeyType
}

export default function PopUp({
    popUpKey,
    children,
    customShowButton,
    showButtonContent,
    showButtonClass,
    showButtonStyle,
    ariaLabel,
    storeInUrl = false,
}: PropTypes) {
    const router = useSiteRouter()
    const searchParams = useSearchParams()
    // The page as the app routes it, which the router resolves for the domain the visitor is on.
    const pathName = useDomainContext().path
    const [isOpen, setIsOpen] = useState(() => storeInUrl && searchParams.get('pop-up-key') === String(popUpKey))

    const popUpContext = useContext(PopUpContext)
    const triggerRef = useRef<HTMLButtonElement>(null)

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
                <PopUpDialog triggerRef={triggerRef} close={handleClosing}>
                    { children }
                </PopUpDialog>
            </Suspense>,
            container
        )
    }</>
}

/**
 * Keeps the tap under way from ending in a click, which would land on what the pop-up covered. The touch ends where it
 * began, also when that has left the document with the pop-up, so nothing above it hears the end.
 */
function preventClickOfTap(target: EventTarget | null) {
    const preventClick = (event: Event) => {
        if (event.cancelable) event.preventDefault()
    }
    target?.addEventListener('touchend', preventClick, { once: true })
    // One that is cancelled has no end, and the next tap there is another.
    target?.addEventListener('touchcancel', () => target.removeEventListener('touchend', preventClick), { once: true })
}
