'use client'
import {
    AddPartSubSubmitter,
    RemovePartSubSubmitter,
    SectionUpdateSubSubmitter,
} from './articleSectionSubSubmitters'
import { ImageSubSubmitter } from '@/cms/CmsImage/imageSubSubmitter'
import { LinkSubSubmitter } from '@/cms/CmsLink/linkSubSubmitter'
import { ParagraphSubSubmitter } from '@/cms/CmsParagraph/DeclaredParagraphEditor'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { AuthorizerDataInput, ImplementationParamsInput, ImplementedCapability } from '@/hooks/useCapability'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

/**
 * The editor of an owner's sections, from the capabilities of its implementation of
 * `articleSectionContract`, its own or its article's `sections`. `ArticleSectionEditor` is placed
 * around the sections, given the implementation params and the rules' data once, and the image
 * rule's data apart, since it takes the linked image's collection too. Each form of a section stands
 * inside the owner's submitter of its entry, and shows to those its rule lets in.
 */
export function implementArticleSectionEditor<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams = never>({
    capabilities,
}: {
    capabilities: ArticleSectionEditorCapabilities<EntryRule, ImageRule, ImplementationParams>,
}) {
    const UpdateSubmitter = SectionUpdateSubSubmitter.implement(capabilities.update)
    const AddPartSubmitter = AddPartSubSubmitter.implement(capabilities.addPart)
    const RemovePartSubmitter = RemovePartSubSubmitter.implement(capabilities.removePart)
    const ParagraphSubmitter = ParagraphSubSubmitter.implement(capabilities.cmsParagraph)
    const ImageSubmitter = ImageSubSubmitter.implement(capabilities.cmsImage)
    const LinkSubmitter = LinkSubSubmitter.implement(capabilities.cmsLink)

    function ArticleSectionEditor(props: ArticleSectionEditorProps<EntryRule, ImageRule, ImplementationParams>) {
        const { children, image } = props

        return <UpdateSubmitter {...props}>
            <AddPartSubmitter {...props}>
                <RemovePartSubmitter {...props}>
                    <ParagraphSubmitter {...props}>
                        <ImageSubmitter {...props} {...image}>
                            <LinkSubmitter {...props}>
                                {children}
                            </LinkSubmitter>
                        </ImageSubmitter>
                    </ParagraphSubmitter>
                </RemovePartSubmitter>
            </AddPartSubmitter>
        </UpdateSubmitter>
    }

    return { ArticleSectionEditor } as const
}

type ArticleSectionContract = typeof articleSectionContract
type ArticleSectionEntryKey = Exclude<keyof ArticleSectionContract, 'implement' | 'cmsImage'>

/**
 * The capabilities of an owner's implementation of `articleSectionContract`, as `defineCapabilities`
 * gives them on the owner's key or under its article's `sections`. The cms image has a rule of its own.
 */
export type ArticleSectionEditorCapabilities<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & {
        readonly [Key in ArticleSectionEntryKey]: ImplementedCapability<
            ArticleSectionContract[Key], EntryRule, ImplementationParams
        >
    }
    & { readonly cmsImage: ImplementedCapability<ArticleSectionContract['cmsImage'], ImageRule, ImplementationParams> }

export type ArticleSectionEditorProps<EntryRule extends Rule, ImageRule extends Rule, ImplementationParams> =
    & ImplementationParamsInput<ImplementationParams>
    & AuthorizerDataInput<EntryRule>
    & {
        /** The data of the cms images' rule, which before an image is picked has `linkedImageCollection: null`. */
        image: AuthorizerDataInput<ImageRule>,
        children: ReactNode,
    }
