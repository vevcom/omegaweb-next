'use client'
import { useCreateApiKeyResult } from './apiKeySubmitters'
import { PopUpContext } from '@/contexts/PopUp'
import { useContext, useEffect, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCopy } from '@fortawesome/free-solid-svg-icons'
import type { PopUpKeyType } from '@/contexts/PopUp'

type Color = 'red' | 'green' | null

const copySuccessColorClass = {
    red: 'text-error',
    green: 'text-success',
}

/**
 * The key the create form around it was given, which is shown this once, beside the form. The pop-up closes
 * 20 seconds after.
 */
export default function ShownApiKey({ popUpKey }: { popUpKey: PopUpKeyType }) {
    const apiKeyToShow = useCreateApiKeyResult()?.key
    const [copySuccess, setCopySuccess_] = useState<{
        color: Color
        message: string | null
    }>({ color: null, message: null })
    const removePopUp = useContext(PopUpContext)?.remove

    useEffect(() => {
        if (!apiKeyToShow) return undefined
        const timer = setTimeout(() => {
            removePopUp?.(popUpKey)
        }, 20_000)
        return () => clearTimeout(timer)
    }, [apiKeyToShow, removePopUp, popUpKey])

    const setCopySuccess = (message: string | null, color: Color) => {
        setCopySuccess_({
            color,
            message,
        })
        setTimeout(() => setCopySuccess_({ message: null, color: null }), 5_000)
    }

    const copyAPIKeyToClipboard = () => {
        if (!apiKeyToShow) return setCopySuccess('Ingen nøkkel å kopiere', 'red')
        return navigator.clipboard.writeText(apiKeyToShow).then(
            () => setCopySuccess('Kopiert!', 'green')
        ).catch(
            () => setCopySuccess('Kunne ikke kopiere nøkkel', 'red')
        )
    }

    const colorClass = copySuccess.color ? copySuccessColorClass[copySuccess.color] : ''

    return (
        <div className="col-start-2 row-start-1 row-span-3 flex flex-col h-full justify-start">
            <h3>Nøkkel</h3>
            <div className="flex items-center gap-[1em]">
                {apiKeyToShow ? <p>{apiKeyToShow}</p> : <i>Generer en nøkkel først</i>}
                {apiKeyToShow && (
                    <button
                        type="button"
                        className="
                            bg-transparent border-none
                            [&_svg]:text-base-content/80 [&_svg]:w-[1.5em]! [&_svg]:h-[1.5em]!
                        "
                        onClick={copyAPIKeyToClipboard}
                    >
                        <FontAwesomeIcon icon={faCopy} />
                    </button>
                )}
            </div>
            {
                copySuccess && <p className={
                    `
                        my-[.5em] mx-0
                        ${colorClass}
                    `
                }>
                    {copySuccess.message}
                </p>
            }
        </div>
    )
}
