'use client'
import { Form } from '@/components/Form/Declared/Form'
import { articleContract } from '@/cms/articles/contract'
import { implementArticleSectionSubmitters } from '@/cms/ArticleSection/ArticleSectionSubmitters'
import { implementCmsImageSubmitter } from '@/cms/CmsImage/CmsImageSubmitter'
import { appHref } from '@/lib/sites/href'
import { renameVevenUriInPath } from '@/lib/urlEncoding'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import type { ArticleSectionCapabilities, ArticleSectionSubmitters } from '@/cms/ArticleSection/ArticleSectionSubmitters'
import type { CmsImageSubmitter } from '@/cms/CmsImage/CmsImageSubmitter'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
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
const UpdateArticleSubSubmitter = Form.NewSubSubmitter(
    {
        subContract: articleContract.update,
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
                    <Form.SubmitButton>Lagre</Form.SubmitButton>
                </div>
            )}</Values>
        )}</Values>
    </>,
)

/** A section added where its button stands, with the parts it starts with. */
const AddSectionSubSubmitter = Form.NewSubSubmitter({ subContract: articleContract.addSection }, ({ Field }) => <>
    <Field kind="hidden" name="includeParts" label="Deler" />
    <Field kind="hidden" name="afterSectionId" label="Etter seksjon" />
    <Form.UnstyledSubmitButton title="Ny seksjon her" aria-label="Ny seksjon her" className={inserterButtonClassName}>
        <FontAwesomeIcon icon={faPlus} className="text-xs" />
    </Form.UnstyledSubmitButton>
    <Form.SubmitError errorRoom={false} />
</>)

/** The order of the sections, dragged into place and saved whole, which a refused drag puts back. */
const ReorderSectionsSubSubmitter = Form.NewSubSubmitter(
    { subContract: articleContract.reorderSections, revertToDefaultsOnError: true },
    ({ Field }) => ({ renderItem }: ReorderSectionsProps) => (
        <Field kind="order" name="sectionIds" label="Rekkefølge" errorRoom={false} renderItem={renderItem} />
    ),
)

/**
 * An owner's submitters of its article, from the capabilities of its implementation of `articleContract`, in the
 * same shape: its sections' under `sections`.
 */
export function implementArticleSubmitters<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams = never>(
    capabilities: ArticleCapabilities<EntryRule, ImageRule, ImplementationParams>,
): ArticleSubmitters<EntryRule, ImageRule, ImplementationParams> {
    const update = UpdateArticleSubSubmitter.implement(capabilities.update)
    const addSection = AddSectionSubSubmitter.implement(capabilities.addSection)
    const reorderSections = ReorderSectionsSubSubmitter.implement(capabilities.reorderSections)
    return {
        update,
        addSection,
        reorderSections,
        coverImage: implementCmsImageSubmitter(capabilities.coverImage),
        sections: implementArticleSectionSubmitters(capabilities.sections),
    }
}

export type ArticleSubmitters<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> = {
    update: Form.ImplementedSubmitter<ArticleContract['update'], EntryRule, ImplementationParams, string>,
    addSection: Form.ImplementedSubmitter<ArticleContract['addSection'], EntryRule, ImplementationParams>,
    reorderSections: Form.ImplementedSubmitter<
        ArticleContract['reorderSections'], EntryRule, ImplementationParams, never, ReorderSectionsProps
    >,
    coverImage: CmsImageSubmitter<ImageRule, ImplementationParams>,
    sections: ArticleSectionSubmitters<EntryRule, ImageRule, ImplementationParams>,
}

type ArticleContract = typeof articleContract
type ArticleEntryKey = Exclude<keyof ArticleContract, 'implement' | 'coverImage' | 'sections'>

/**
 * The capabilities of an owner's implementation of `articleContract`, as `defineCapabilities` gives them on the
 * owner's key, its sections' under `sections`. The cms images have a rule of their own.
 */
export type ArticleCapabilities<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & { readonly [Key in ArticleEntryKey]: ImplementedCapability<ArticleContract[Key], EntryRule, ImplementationParams> }
    & { readonly coverImage: ImplementedCapability<ArticleContract['coverImage'], ImageRule, ImplementationParams> }
    & { readonly sections: ArticleSectionCapabilities<EntryRule, ImageRule, ImplementationParams> }

/** Draws the section of an id with the handle it is dragged by. */
type ReorderSectionsProps = {
    renderItem: (id: number, extras: { handle: ReactNode, index: number }) => ReactNode,
}
