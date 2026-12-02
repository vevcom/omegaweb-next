'use client'
import { ArticleEditorContext } from './articleEditorContext'
import { AddSectionSubSubmitter, ArticleNameSubSubmitter, ReorderSectionsSubSubmitter } from './articleSubSubmitters'
import { implementArticleSectionEditor } from '@/cms/ArticleSection/ArticleSectionEditor'
import { ImageSubSubmitter } from '@/cms/CmsImage/imageSubSubmitter'
import { useCallback, useMemo } from 'react'
import type { articleContract } from '@/cms/articles/contract'
import type { ArticleSectionEditorCapabilities, ArticleSectionEditorProps } from '@/cms/ArticleSection/ArticleSectionEditor'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

/**
 * The editor of an owner's article, from the capabilities of its implementation of
 * `articleContract`, its sections' through the sections' editor. `ArticleEditor` is placed around
 * `Article`, given the implementation params and the rules' data once, and the image rules' data
 * apart, since those take the linked image's collection too. Each form of the article stands inside
 * the owner's submitter of its entry, and shows to those its rule lets in.
 */
export function implementArticleEditor<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams = never>({
    capabilities,
}: {
    capabilities: ArticleEditorCapabilities<EntryRule, ImageRule, ImplementationParams>,
}) {
    const NameSubmitter = ArticleNameSubSubmitter.implement(capabilities.update)
    const AddSectionSubmitter = AddSectionSubSubmitter.implement(capabilities.addSection)
    const ReorderSectionsSubmitter = ReorderSectionsSubSubmitter.implement(capabilities.reorderSections)
    const CoverImageSubmitter = ImageSubSubmitter.implement(capabilities.coverImage)
    const { ArticleSectionEditor } = implementArticleSectionEditor({ capabilities: capabilities.sections })

    function ArticleEditor(props: ArticleSectionEditorProps<EntryRule, ImageRule, ImplementationParams>) {
        const { children, image } = props
        const aroundCoverImage = useCallback(
            (coverImage: ReactNode) => <CoverImageSubmitter {...props} {...image}>{coverImage}</CoverImageSubmitter>,
            [props, image],
        )
        const editor = useMemo(() => ({ aroundCoverImage }), [aroundCoverImage])

        return <NameSubmitter {...props}>
            <AddSectionSubmitter {...props}>
                <ReorderSectionsSubmitter {...props}>
                    <ArticleSectionEditor {...props}>
                        <ArticleEditorContext.Provider value={editor}>
                            {children}
                        </ArticleEditorContext.Provider>
                    </ArticleSectionEditor>
                </ReorderSectionsSubmitter>
            </AddSectionSubmitter>
        </NameSubmitter>
    }

    return { ArticleEditor } as const
}

type ArticleContract = typeof articleContract
type ArticleEntryKey = Exclude<keyof ArticleContract, 'implement' | 'coverImage' | 'sections'>

/**
 * The capabilities of an owner's implementation of `articleContract`, as `defineCapabilities` gives
 * them on the owner's key, its sections' under `sections`. The cms images have a rule of their own.
 */
export type ArticleEditorCapabilities<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & { readonly [Key in ArticleEntryKey]: ImplementedCapability<ArticleContract[Key], EntryRule, ImplementationParams> }
    & { readonly coverImage: ImplementedCapability<ArticleContract['coverImage'], ImageRule, ImplementationParams> }
    & { readonly sections: ArticleSectionEditorCapabilities<EntryRule, ImageRule, ImplementationParams> }
