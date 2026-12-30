'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { articleContract } from '@/cms/articles/contract'
import { appHref } from '@/lib/sites/href'
import { renameVevenUriInPath } from '@/lib/urlEncoding'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'

export const articleNameClassName = 'text-xxl font-secondary uppercase text-white z-2 relative'

const inserterButtonClassName = `
    relative size-6 rounded-full border-none bg-primary text-primary-content grid place-items-center cursor-pointer
    opacity-40 transition-opacity
    hover:opacity-100
    focus-visible:opacity-100
    group-hover/inserter:opacity-100
`

/**
 * The name, edited in place and saved with its button or Enter. On some pages the address ends in the article's
 * name and id, so once it is saved the page goes to the address of the new name, and stays where it is on a page
 * whose address ends in none.
 */
export const UpdateArticleSubmitter = Submitter.fromContract(
    {
        entry: articleContract.update,
        navigateOnSuccess: (_, path: string, article) => {
            const renamed = renameVevenUriInPath(path, article.name, article.id)
            return renamed === null || renamed === path ? null : appHref(renamed)
        },
    },
    ({ Field, Values }) => <>
        <Field
            kind="inPlaceText"
            name="name"
            label="Navn"
            as="h1"
            className={articleNameClassName}
            errorRoom={false}
        />
        <Values of={['name']}>{([name]) => (
            <Values of={['name']} saved>{([saved]) => name !== saved && (
                <div className="
                    absolute bottom-full left-0 w-[200px]
                    [&_button]:my-2 [&_button]:mx-0
                ">
                    <Form.SubmitButton.Styled>Lagre</Form.SubmitButton.Styled>
                </div>
            )}</Values>
        )}</Values>
    </>,
)

/** A section added where its button stands, with the parts it starts with. */
export const AddSectionSubmitter = Submitter.fromContract({ entry: articleContract.addSection }, ({ Field }) => <>
    <Field kind="hidden" name="includeParts" label="Deler" />
    <Field kind="hidden" name="afterSectionId" label="Etter seksjon" />
    <Form.SubmitButton.Unstyled title="Ny seksjon her" aria-label="Ny seksjon her" className={inserterButtonClassName}>
        <FontAwesomeIcon icon={faPlus} className="text-xs" />
    </Form.SubmitButton.Unstyled>
    <Form.SubmitError errorRoom={false} />
</>)

/** The order of the sections, dragged into place and saved whole, which a refused drag puts back. */
export const ReorderSectionsSubmitter = Submitter.fromContract(
    { entry: articleContract.reorderSections, revertToDefaultsOnError: true },
    ({ Field }) => ({ renderItem }: ReorderSectionsProps) => (
        <Field kind="order" name="sectionIds" label="Rekkefølge" errorRoom={false} renderItem={renderItem} />
    ),
)

/** Draws the section of an id with the handle it is dragged by. */
type ReorderSectionsProps = {
    renderItem: (id: number, extras: { handle: ReactNode, index: number }) => ReactNode,
}
