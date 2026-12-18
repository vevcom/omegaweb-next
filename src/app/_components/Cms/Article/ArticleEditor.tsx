'use client'
import { ArticleEditorContext } from './articleEditorContext'
import { AddSectionSubSubmitter, ArticleNameSubSubmitter, ReorderSectionsSubSubmitter } from './articleSubSubmitters'
import {
    AddPartSubSubmitter,
    RemovePartSubSubmitter,
    SectionUpdateSubSubmitter,
} from '@/cms/ArticleSection/articleSectionSubSubmitters'
import { ImageSubSubmitter } from '@/cms/CmsImage/imageSubSubmitter'
import { LinkSubSubmitter } from '@/cms/CmsLink/linkSubSubmitter'
import { ParagraphSubSubmitter } from '@/cms/CmsParagraph/DeclaredParagraphEditor'
import { useCallback, useMemo } from 'react'
import type { articleContract } from '@/cms/articles/contract'
import type { AuthorizerDataInput, ImplementationParamsInput, ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

/**
 * The editor of an owner's article, from the capabilities of its implementation of
 * `articleContract`. `ArticleEditor` is placed around `Article`, given
 * the implementation params and the rules' data once, and the image rules' data apart, since those
 * take the linked image's collection too. Each form of the article stands inside the owner's
 * submitter of its entry, and shows to those its rule lets in.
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
    const SectionUpdateSubmitter = SectionUpdateSubSubmitter.implement(capabilities.updateSection)
    const AddPartSubmitter = AddPartSubSubmitter.implement(capabilities.addPart)
    const RemovePartSubmitter = RemovePartSubSubmitter.implement(capabilities.removePart)
    const ParagraphSubmitter = ParagraphSubSubmitter.implement(capabilities.cmsParagraph)
    const SectionImageSubmitter = ImageSubSubmitter.implement(capabilities.cmsImage)
    const LinkSubmitter = LinkSubSubmitter.implement(capabilities.cmsLink)

    function ArticleEditor(props: ArticleEditorProps<EntryRule, ImageRule, ImplementationParams>) {
        const { children, image } = props
        const aroundCoverImage = useCallback(
            (coverImage: ReactNode) => <CoverImageSubmitter {...props} {...image}>{coverImage}</CoverImageSubmitter>,
            [props, image],
        )
        const editor = useMemo(() => ({ aroundCoverImage }), [aroundCoverImage])

        return <NameSubmitter {...props}>
            <AddSectionSubmitter {...props}>
                <ReorderSectionsSubmitter {...props}>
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
                </ReorderSectionsSubmitter>
            </AddSectionSubmitter>
        </NameSubmitter>
    }

    return { ArticleEditor } as const
}

type ArticleContract = typeof articleContract
type ArticleImageKey = 'coverImage' | 'cmsImage'
type ArticleEntryKey = Exclude<keyof ArticleContract, 'implement' | ArticleImageKey>

/**
 * The capabilities of an owner's implementation of `articleContract`, as `defineCapabilities` gives
 * them on the owner's key. The cms images have a rule of their own.
 */
export type ArticleEditorCapabilities<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & { readonly [Key in ArticleEntryKey]: ImplementedCapability<ArticleContract[Key], EntryRule, ImplementationParams> }
    & { readonly [Key in ArticleImageKey]: ImplementedCapability<ArticleContract[Key], ImageRule, ImplementationParams> }

type ArticleEditorProps<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>
    & {
        /** The data of the cms images' rule, which before an image is picked has `linkedImageCollection: null`. */
        image: AuthorizerDataInput<ImageRule>,
        children: ReactNode,
    }
