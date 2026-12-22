import RemovePart from './RemovePart'
import SectionToolbar from './SectionToolbar'
import { sectionBackgrounds } from './sectionBackgrounds'
import CmsLink from '@/cms/CmsLink/CmsLink'
import CmsImage from '@/cms/CmsImage/CmsImage'
import CmsParagraph from '@/cms/CmsParagraph/CmsParagraph'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { articleSectionContract } from '@/cms/articleSections/contract'
import type { ExpandedArticleSection } from '@/cms/articleSections/types'

type PropTypes = {
    articleSection: ExpandedArticleSection
    /** The owner's capabilities of its sections, which save the section's forms and decide who may. */
    capabilities: ClientCapabilities.Of<typeof articleSectionContract>
    imageFit?: 'cover' | 'contain'
}

const removerClassName = 'absolute -top-[10px] -right-[10px] z-2'

// The toolbar is only there in edit mode, so it is what keeps an empty section tall enough to point at.
const editModeClassName = 'has-[>[data-section-toolbar]]:min-h-16'

const imageFitClassNames = {
    cover: '[&>*:first-child_img]:object-cover',
    contain: '[&>*:first-child_img]:object-contain',
}

/** A section of an article, or one an owner has outside any article. */
export default function ArticleSection({
    articleSection,
    capabilities,
    imageFit = 'cover',
}: PropTypes) {
    const { cmsParagraph, cmsImage, cmsLink } = articleSection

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
                        capability={ClientCapabilities.under(capabilities, 'cmsImage')}
                    />
                </span>
                <div className={removerClassName}>
                    <RemovePart
                        capability={ClientCapabilities.under(capabilities, 'removePart')}
                        part="cmsImage"
                        articleSectionName={articleSection.name}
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
                capabilities={capabilities}
                articleSection={articleSection}
                has={{ cmsParagraph: Boolean(cmsParagraph), cmsImage: Boolean(cmsImage), cmsLink: Boolean(cmsLink) }}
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
                                    capability={ClientCapabilities.under(capabilities, 'removePart')}
                                    part="cmsParagraph"
                                    articleSectionName={articleSection.name}
                                />
                            </div>
                            <CmsParagraph
                                cmsParagraph={cmsParagraph}
                                capability={ClientCapabilities.under(capabilities, 'cmsParagraph')}
                                className="z-1"
                            />
                        </span>
                    }
                    {
                        cmsLink &&
                        <div className="relative isolate mt-2 max-w-[200px]">
                            <div className={removerClassName}>
                                <RemovePart
                                    capability={ClientCapabilities.under(capabilities, 'removePart')}
                                    part="cmsLink"
                                    articleSectionName={articleSection.name}
                                />
                            </div>
                            <CmsLink
                                className="z-1"
                                cmsLink={cmsLink}
                                capability={ClientCapabilities.under(capabilities, 'cmsLink')}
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
