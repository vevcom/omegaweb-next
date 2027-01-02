'use client'
import useOnNavigation from '@/hooks/useOnNavigation'
import React, { createContext, useState, useCallback } from 'react'

export type PopUpKeyType = number | string

type PopUpContextType = {
    show: (key: PopUpKeyType) => void,
    remove: (key: PopUpKeyType) => void,
    keyOfCurrentNode: PopUpKeyType | undefined,
    /** Where the open pop-up is shown, through a portal from where it is placed. */
    container: HTMLElement | null,
        } | null

export const PopUpContext = createContext<PopUpContextType>(null)

/** The key of the open pop-up a component is rendered inside, or null outside one. */
export const InsidePopUpContext = createContext<PopUpKeyType | null>(null)

export default function PopUpProvider({ children }: { children: React.ReactNode }) {
    const [keyOfCurrentNode, setKeyOfCurrentNode] = useState<PopUpKeyType>()
    const [container, setContainer] = useState<HTMLElement | null>(null)
    useOnNavigation(() => setKeyOfCurrentNode(undefined))

    const show = useCallback((key: PopUpKeyType) => {
        setKeyOfCurrentNode(key)
    }, [])

    // Compares against the state at the time of removal rather than at the last render, since it is
    // also called from cleanups and timeouts that hold on to an older render's context.
    const remove = useCallback((key: PopUpKeyType) => {
        setKeyOfCurrentNode(open => (open === key ? undefined : open))
    }, [])

    return (
        <PopUpContext.Provider value={{
            show,
            remove,
            keyOfCurrentNode,
            container,
        }}>
            <div ref={setContainer} className="contents" />
            {children}
        </PopUpContext.Provider>
    )
}
