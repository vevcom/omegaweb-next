'use client'
import useMenu from '@/hooks/useMenu'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faBars, faXmark } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'

type PropTypes = {
    children: ReactNode,
    openLabel: string,
    closeLabel: string,
    /** Whether the menu is open when the visitor arrives at the current page. */
    openOnArrival: boolean,
}

/**
 * A side menu, which on a phone is closed and slides in from a button in the nav bar. The caller supplies its box on
 * desktop: width, scroll and background. On a phone no ancestor may clip or transform it, since it is fixed to the screen.
 */
export default function SlideInMenu({ children, openLabel, closeLabel, openOnArrival }: PropTypes) {
    const { open, setOpen, close, ref, toggleRef } = useMenu(openOnArrival)

    return <>
        <div
            className={`
                hidden
                max-mobile:block
                fixed inset-0 z-4 bg-black/50 transition-[opacity,visibility] duration-300 ease-[ease]
                ${open ? 'opacity-100 visible' : 'opacity-0 invisible'}
            `}
        />
        <div ref={ref}>
            <button
                ref={toggleRef}
                type="button"
                // The nav bar makes room for the button when it finds this attribute.
                data-slide-sidebar-toggle
                className="
                    hidden
                    max-mobile:flex
                    items-center justify-center fixed z-6 size-[44px] border-none rounded-full bg-base-100
                    top-[calc(var(--gap)+6px+env(safe-area-inset-top))]
                    right-[calc(2*var(--gap)+env(safe-area-inset-right))] text-base-content cursor-pointer
                "
                aria-label={open ? closeLabel : openLabel}
                aria-expanded={open}
                onClick={() => setOpen(previousOpen => !previousOpen)}
            >
                <FontAwesomeIcon icon={open ? faXmark : faBars} />
            </button>
            <aside
                // Also for the link of the page being shown, which leads nowhere new.
                onClick={event => {
                    if (event.target instanceof Element && event.target.closest('a')) close()
                }}
                className={`
                    flex flex-col gap-1 overflow-y-auto h-full text-base-content
                    max-mobile:fixed max-mobile:left-0 max-mobile:w-[min(85vw,320px)] max-mobile:h-auto max-mobile:m-0
                    max-mobile:top-[calc(56px+2*var(--gap)+env(safe-area-inset-top))]
                    max-mobile:bottom-[calc(64px+2*var(--gap)+env(safe-area-inset-bottom))] max-mobile:p-2
                    max-mobile:bg-base-100 max-mobile:rounded-r-round max-mobile:z-5
                    max-mobile:transition-[translate,visibility] max-mobile:duration-300 max-mobile:ease-[ease]
                    ${open ? 'max-mobile:translate-x-0' : 'max-mobile:-translate-x-full max-mobile:invisible'}
                `}
            >
                {children}
            </aside>
        </div>
    </>
}
