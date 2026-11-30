'use client'
import { ArticleEditorContext } from './articleEditorContext'
import { AddSectionSubSubmitter, ArticleNameSubSubmitter } from './articleSubSubmitters'
import {
    AddPartSubSubmitter,
    RemovePartSubSubmitter,
    SectionUpdateSubSubmitter,
} from '@/cms/ArticleSection/articleSectionSubSubmitters'
import { ImageSubSubmitter } from '@/cms/CmsImage/imageSubSubmitter'
import { LinkSubSubmitter } from '@/cms/CmsLink/linkSubSubmitter'
import { ParagraphSubSubmitter } from '@/cms/CmsParagraph/DeclaredParagraphEditor'
import useAction from '@/hooks/useAction'
import { useCallback, useMemo } from 'react'
import type { articleContract } from '@/cms/articles/contract'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { AuthorizerDataInput, ImplementationParamsInput, ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

/**
 * The editor of an owner's article, from the capabilities of its implementations of
 * `articleContract` and `articleSectionContract`. `ArticleEditor` is placed around `Article`, given
 * the implementation params and the rules' data once, and the image rules' data apart, since those
 * take the linked image's collection too. Each form of the article stands inside the owner's
 * submitter of its entry, and shows to those its rule lets in.
 */
export function implementArticleEditor<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams = never>({
    capabilities,
}: {
    capabilities: ArticleEditorCapabilities<EntryRule, ImageRule, ImplementationParams>,
}) {
    const NameSubmitter = ArticleNameSubSubmitter.implement(capabilities.article.update)
    const AddSectionSubmitter = AddSectionSubSubmitter.implement(capabilities.article.addSection)
    const CoverImageSubmitter = ImageSubSubmitter.implement(capabilities.article.coverImage)
    const SectionUpdateSubmitter = SectionUpdateSubSubmitter.implement(capabilities.articleSections.update)
    const AddPartSubmitter = AddPartSubSubmitter.implement(capabilities.articleSections.addPart)
    const RemovePartSubmitter = RemovePartSubSubmitter.implement(capabilities.articleSections.removePart)
    const ParagraphSubmitter = ParagraphSubSubmitter.implement(capabilities.articleSections.cmsParagraph)
    const SectionImageSubmitter = ImageSubSubmitter.implement(capabilities.articleSections.cmsImage)
    const LinkSubmitter = LinkSubSubmitter.implement(capabilities.articleSections.cmsLink)

    function ArticleEditor(props: ArticleEditorProps<EntryRule, ImageRule, ImplementationParams>) {
        const { children, image } = props
        // The one save of the article not through a submitter, until a form that saves itself no longer
        // rebuilds what an order field holds.
        const { run } = useAction(capabilities.article.reorderSections, props)
        const reorderSections = useCallback(
            (articleId: number, sectionIds: number[]) => run({ params: { articleId }, data: { sectionIds } }),
            [run],
        )
        const aroundCoverImage = useCallback(
            (coverImage: ReactNode) => <CoverImageSubmitter {...props} {...image}>{coverImage}</CoverImageSubmitter>,
            [props, image],
        )
        const editor = useMemo(() => ({ aroundCoverImage, reorderSections }), [aroundCoverImage, reorderSections])

        return <NameSubmitter {...props}>
            <AddSectionSubmitter {...props}>
                <SectionUpdateSubmitter {...props}>
                    <AddPartSubmitter {...props}>
                        <RemovePartSubmitter {...props}>
                            <ParagraphSubmitter {...props}>
                                <SectionImageSubmitter {...props} {...image}>
                                    <LinkSubmitter {...props}>
                                        <ArticleEditorContext.Provider value={editor}>
                                            {children}
                                        </ArticleEditorContext.Provider>
                                    </LinkSubmitter>
                                </SectionImageSubmitter>
                            </ParagraphSubmitter>
                        </RemovePartSubmitter>
                    </AddPartSubmitter>
                </SectionUpdateSubmitter>
            </AddSectionSubmitter>
        </NameSubmitter>
    }

    return { ArticleEditor } as const
}

type ArticleContract = typeof articleContract
type ArticleSectionContract = typeof articleSectionContract

/**
 * The capabilities of an owner's implementations of the two sub-contracts, as `defineCapabilities`
 * gives them on its keys `article` and `articleSections`. The cms images have a rule of their own.
 */
export type ArticleEditorCapabilities<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> = {
    readonly article: {
        readonly update: ImplementedCapability<ArticleContract['update'], EntryRule, ImplementationParams>,
        readonly addSection: ImplementedCapability<ArticleContract['addSection'], EntryRule, ImplementationParams>,
        readonly reorderSections: ImplementedCapability<
            ArticleContract['reorderSections'], EntryRule, ImplementationParams
        >,
        readonly coverImage: ImplementedCapability<ArticleContract['coverImage'], ImageRule, ImplementationParams>,
    },
    readonly articleSections: {
        readonly update: ImplementedCapability<ArticleSectionContract['update'], EntryRule, ImplementationParams>,
        readonly addPart: ImplementedCapability<ArticleSectionContract['addPart'], EntryRule, ImplementationParams>,
        readonly removePart: ImplementedCapability<ArticleSectionContract['removePart'], EntryRule, ImplementationParams>,
        readonly cmsParagraph: ImplementedCapability<
            ArticleSectionContract['cmsParagraph'], EntryRule, ImplementationParams
        >,
        readonly cmsImage: ImplementedCapability<ArticleSectionContract['cmsImage'], ImageRule, ImplementationParams>,
        readonly cmsLink: ImplementedCapability<ArticleSectionContract['cmsLink'], EntryRule, ImplementationParams>,
    },
}

type ArticleEditorProps<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>
    & {
        /** The data of the cms images' rule, which before an image is picked has `linkedImageCollection: null`. */
        image: AuthorizerDataInput<ImageRule>,
        children: ReactNode,
    }
