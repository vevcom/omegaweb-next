import RemovePart from './RemovePart'
import SectionToolbar from './SectionToolbar'
import { sectionBackgrounds } from './sectionBackgrounds'
import CmsLink from '@/cms/CmsLink/CmsLink'
import CmsImage from '@/cms/CmsImage/CmsImage'
import CmsParagraph from '@/cms/CmsParagraph/CmsParagraph'
import { ParagraphEditor } from '@/cms/CmsParagraph/DeclaredParagraphEditor'
import { capabilitiesToJsObject } from '@/auth/authorizer/capabilities'
import type { ExpandedArticleSection } from '@/cms/articleSections/types'
import type { Capabilities } from '@/auth/authorizer/capabilities'

type PropTypes = {
    articleSection: ExpandedArticleSection
    capabilities: Capabilities<'canEdit'>
    imageFit?: 'cover' | 'contain'
}

const removerClassName = 'absolute -top-[10px] -right-[10px] z-2'

// The toolbar is only there in edit mode, so it is what keeps an empty section tall enough to point at.
const editModeClassName = 'has-[>[data-section-toolbar]]:min-h-16'

const imageFitClassNames = {
    cover: '[&>*:first-child_img]:object-cover',
    contain: '[&>*:first-child_img]:object-contain',
}

/**
 * A section of an article, or one an owner has outside any article. Its forms save through the
 * submitters the owner's editor places around it.
 */
export default function ArticleSection({
    articleSection,
    capabilities,
    imageFit = 'cover',
}: PropTypes) {
    const { cmsParagraph, cmsImage, cmsLink } = articleSection
    const clientCapabilities = capabilitiesToJsObject(capabilities)

    const cmsImageContent = (
        // cmsImageWithControls fills this box via absolute positioning (see its classes),
        // so it no longer contributes in-flow content .image could size its own width from -
        // give it the configured image width explicitly instead.
        <span className="
            relative isolate max-w-full
            max-mobile:order-2 max-mobile:rounded-round max-mobile:h-[min(300px,40vh)]
        " style={{ width: articleSection.imageSize }}>
            {cmsImage && <>
                <span className={`
                    absolute inset-0 flex overflow-hidden z-1
                    [&>*:first-child]:absolute [&>*:first-child]:inset-0 [&>*:first-child]:w-full [&>*:first-child]:h-full
                    [&>*:first-child]:rounded-round [&>*:first-child]:overflow-hidden [&>*:first-child]:max-w-[90vw]
                    [&>*:first-child>*]:min-w-full [&>*:first-child>*]:max-w-[83vw]
                    [&>*:first-child_div]:absolute [&>*:first-child_div]:inset-0 [&>*:first-child_div]:w-full
                    [&>*:first-child_div]:h-full
                    [&>*:first-child_img]:absolute [&>*:first-child_img]:inset-0 [&>*:first-child_img]:w-full
                    [&>*:first-child_img]:h-full
                    ${imageFitClassNames[imageFit]}
                `}>
                    <CmsImage
                        width={articleSection.imageSize}
                        cmsImage={cmsImage}
                        capabilities={capabilities}
                    />
                </span>
                <div className={removerClassName}>
                    <RemovePart
                        part="cmsImage"
                        articleSectionName={articleSection.name}
                        capabilities={clientCapabilities}
                    />
                </div>
            </>
            }
        </span>
    )

    return (
        <section className={`
            group/section relative isolate grid grid-cols-[minmax(0,1fr)]
            ${editModeClassName}
            ${sectionBackgrounds[articleSection.background].className}
        `}>
            <SectionToolbar
                articleSection={articleSection}
                has={{ cmsParagraph: Boolean(cmsParagraph), cmsImage: Boolean(cmsImage), cmsLink: Boolean(cmsLink) }}
                capabilities={clientCapabilities}
            />
            <span
                className="
                    flex flex-row flex-wrap gap-4
                    max-mobile:flex-col max-mobile:flex-nowrap
                    [&>*:first-child]:z-2
                    [&>*:nth-child(2)]:z-1
                "
            >
                {
                    cmsImage && articleSection.imagePosition === 'LEFT' &&
                        cmsImageContent
                }
                <div className="
                    min-h-full min-w-0 flex-1 flex flex-col mb-2
                    max-mobile:min-h-auto max-mobile:order-1
                ">
                    {
                        cmsParagraph &&
                        <span className="
                            relative isolate flex-[1_1_100%]
                            [&_[data-save-status]]:right-[26px]
                            max-mobile:mr-2
                        ">
                            <div className={removerClassName}>
                                <RemovePart
                                    part="cmsParagraph"
                                    articleSectionName={articleSection.name}
                                    capabilities={clientCapabilities}
                                />
                            </div>
                            <CmsParagraph
                                cmsParagraph={cmsParagraph}
                                className="z-1"
                                editor={<ParagraphEditor cmsParagraph={cmsParagraph} />}
                                capabilities={capabilities}
                            />
                        </span>
                    }
                    {
                        cmsLink &&
                        <div className="relative isolate mt-2 max-w-[200px]">
                            <div className={removerClassName}>
                                <RemovePart
                                    part="cmsLink"
                                    articleSectionName={articleSection.name}
                                    capabilities={clientCapabilities}
                                />
                            </div>
                            <CmsLink
                                className="z-1"
                                capabilities={capabilities}
                                cmsLink={cmsLink}
                            />
                        </div>
                    }
                </div>
                {
                    cmsImage && articleSection.imagePosition === 'RIGHT' &&
                        cmsImageContent
                }
            </span>
        </section>
    )
}
