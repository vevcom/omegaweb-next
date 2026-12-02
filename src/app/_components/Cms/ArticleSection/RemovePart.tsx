'use client'
import { RemovePartField, RemovePartSubSubmitter } from './articleSectionSubSubmitters'
import useEditMode from '@/hooks/useEditMode'
import useClickOutsideRef from '@/hooks/useClickOutsideRef'
import useSiteRouter from '@/hooks/useSiteRouter'
import { Form } from '@/components/Form/Declared/Form'
import { useState } from 'react'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { ArticleSectionPart, RemovePartFromArticleSectionAction } from '@/cms/articleSections/types'
import type { ConfiguredAction } from '@/services/actionTypes'
import type { CapabilitiesJsObject } from '@/auth/authorizer/capabilities'

type PropTypes = {
    part: ArticleSectionPart,
    articleSectionName: string,
    /** The owner's action, for an owner not in the contract form. Left out, the owner's article editor saves. */
    removePartFromArticleSectionAction?: ConfiguredAction<RemovePartFromArticleSectionAction>
    capabilities: CapabilitiesJsObject<'canEdit'>
}

const buttonClassName = 'h-8 rounded-inner border-none flex items-center gap-1 cursor-pointer text-s whitespace-nowrap'
const idleClassName = `
    w-8 justify-center bg-base-200 text-error
    hover:bg-base-300
`
const askingClassName = 'px-2 bg-error text-error-content'

/** Removes a part of a section. The first click asks, on the button itself, and the second removes. */
export default function RemovePart({
    part,
    articleSectionName,
    removePartFromArticleSectionAction,
    capabilities,
}: PropTypes) {
    const editable = useEditMode({ authResult: capabilities.canEdit })

    if (!editable) return null
    if (removePartFromArticleSectionAction) {
        return <RemoveByAction part={part} removePartFromArticleSectionAction={removePartFromArticleSectionAction} />
    }
    return (
        <RemovePartSubSubmitter
            params={{ articleSectionName }}
            defaultValues={{ part }}
            submitButton={false}
            refreshOnSuccess
        >
            <RemovePartField kind="hidden" name="part" label="Del" />
            <AskThenRemove />
        </RemovePartSubSubmitter>
    )
}

/** The button that asks, and once it has asked, the form's own button, which removes. */
function AskThenRemove() {
    const [asking, setAsking] = useState(false)
    const ref = useClickOutsideRef(() => setAsking(false))

    return (
        <div ref={ref}>
            {asking ? (
                <>
                    <Form.UnstyledSubmitButton
                        title="Fjern"
                        aria-label="Bekreft fjerning"
                        autoFocus
                        className={`
                            ${buttonClassName}
                            ${askingClassName}
                        `}
                    >
                        <FontAwesomeIcon icon={faTrash} />
                        Fjern?
                    </Form.UnstyledSubmitButton>
                    <Form.SubmitError className="
                        absolute top-full right-0 z-4 mt-1 px-2 py-1 rounded-inner whitespace-nowrap bg-base-100 text-s
                    " />
                </>
            ) : (
                <button
                    type="button"
                    title="Fjern"
                    aria-label="Fjern"
                    onClick={() => setAsking(true)}
                    className={`
                        ${buttonClassName}
                        ${idleClassName}
                    `}
                >
                    <FontAwesomeIcon icon={faTrash} />
                </button>
            )}
        </div>
    )
}

function RemoveByAction({ part, removePartFromArticleSectionAction }: {
    part: ArticleSectionPart,
    removePartFromArticleSectionAction: ConfiguredAction<RemovePartFromArticleSectionAction>,
}) {
    const { refresh } = useSiteRouter()
    const [state, setState] = useState<'idle' | 'confirming' | 'removing' | 'failed'>('idle')
    const ref = useClickOutsideRef(() => setState('idle'))

    const handleClick = async () => {
        if (state !== 'confirming') {
            setState('confirming')
            return
        }
        setState('removing')
        const result = await removePartFromArticleSectionAction({ data: { part } })
        if (!result.success) {
            setState('failed')
            return
        }
        refresh()
    }
    const asking = state !== 'idle'

    return (
        <div ref={ref}>
            <button
                type="button"
                title="Fjern"
                aria-label={asking ? 'Bekreft fjerning' : 'Fjern'}
                disabled={state === 'removing'}
                onClick={handleClick}
                className={`
                    ${buttonClassName}
                    ${asking ? askingClassName : idleClassName}
                `}
            >
                <FontAwesomeIcon icon={faTrash} />
                {state === 'confirming' && 'Fjern?'}
                {state === 'removing' && 'Fjerner...'}
                {state === 'failed' && 'Kunne ikke fjerne'}
            </button>
        </div>
    )
}
