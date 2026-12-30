'use client'
import { Form } from '@/components/Form/Form'
import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faCopy } from '@fortawesome/free-solid-svg-icons'
import type { CreateApiKeyBody } from './ApiKeySubmitters'

type Color = 'red' | 'green' | null

const copySuccessColorClass = {
    red: 'text-error',
    green: 'text-success',
}

/** The key the create form around it was given, which is shown this once, below its name. */
export default function ShownApiKey({ members: { Result } }: Pick<CreateApiKeyBody, 'members'>) {
    return <Result>
        {created => <ApiKey apiKeyToShow={created?.key} />}
    </Result>
}

function ApiKey({ apiKeyToShow }: { apiKeyToShow: string | undefined }) {
    const [copySuccess, setCopySuccess_] = useState<{
        color: Color
        message: string | null
    }>({ color: null, message: null })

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
        <Form.Text>
            <h3>Nøkkel</h3>
            <div className="flex items-center gap-[1em]">
                {apiKeyToShow ? <p className="wrap-anywhere">{apiKeyToShow}</p> : <i>Generer en nøkkel først</i>}
                {apiKeyToShow && (
                    <button
                        type="button"
                        className="
                            bg-transparent border-none
                            [&_svg]:text-base-content/80 [&_svg]:w-[1.5em]! [&_svg]:h-[1.5em]!
                        "
                        aria-label="Kopier nøkkelen"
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
        </Form.Text>
    )
}
