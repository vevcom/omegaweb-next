'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { articleSectionContract } from '@/cms/articleSections/contract'
import useClickOutsideRef from '@/hooks/useClickOutsideRef'
import { useState } from 'react'
import { faTrash } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { ArticleSection, SectionBackground } from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

const toolbarButtonClassName = `
    h-8 rounded-inner border-none flex items-center gap-1 cursor-pointer text-s whitespace-nowrap
`
const idleClassName = `
    w-8 justify-center bg-base-200 text-error
    hover:bg-base-300
`
const askingClassName = 'px-2 bg-error text-error-content'

/**
 * How a section is shown: each button of its toolbar is one of these, sending the one value it sets, which is
 * `look`, and drawn as `button` says.
 */
export const UpdateSectionSubmitter = Submitter.fromContract(
    { entry: articleSectionContract.update },
    ({ Field }) => ({ look, button }: SectionUpdateProps) => <>
        {look.background !== undefined && <Field kind="hidden" name="background" label="Bakgrunn" />}
        {look.imageSize !== undefined && <Field kind="hidden" name="imageSize" label="Bildestørrelse" />}
        {look.position !== undefined && <Field kind="hidden" name="position" label="Bildets side" />}
        <ToolbarSubmitButton {...button} />
    </>,
)

/** A part added to a section by a button of its toolbar, drawn as `button` says. */
export const AddPartSubmitter = Submitter.fromContract(
    { entry: articleSectionContract.addPart },
    ({ Field }) => ({ button }: AddPartProps) => <>
        <Field kind="hidden" name="part" label="Del" />
        <ToolbarSubmitButton {...button} />
    </>,
)

/** A part removed from a section. The first click asks, on the button itself, and the second removes. */
export const RemovePartSubmitter = Submitter.fromContract({ entry: articleSectionContract.removePart }, ({ Field }) => <>
    <Field kind="hidden" name="part" label="Del" />
    <AskThenRemove />
</>)

type ToolbarButtonProps = Omit<ToolbarButtonLooks, 'disabled'>
type SectionUpdateProps = { look: SectionLook, button: ToolbarButtonProps }
type AddPartProps = { button: ToolbarButtonProps }

/** The button of one of the toolbar's forms, with the error that belongs to no field under it, over what is below. */
function ToolbarSubmitButton({ children, ...attributes }: ToolbarButtonProps) {
    return <>
        <Form.UnstyledSubmitButton {...attributes}>{children}</Form.UnstyledSubmitButton>
        <Form.SubmitError className="
            absolute top-full right-0 z-4 mt-1 px-2 py-1 rounded-inner whitespace-nowrap bg-base-100 text-s
        " />
    </>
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
                            ${toolbarButtonClassName}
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
                        ${toolbarButtonClassName}
                        ${idleClassName}
                    `}
                >
                    <FontAwesomeIcon icon={faTrash} />
                </button>
            )}
        </div>
    )
}

export type SectionLook = { background?: SectionBackground, imageSize?: number, position?: ArticleSection['imagePosition'] }

export type ToolbarButtonLooks = {
    title: string,
    'aria-label': string,
    'aria-pressed'?: boolean,
    disabled?: boolean,
    className: string,
    children?: ReactNode,
}
