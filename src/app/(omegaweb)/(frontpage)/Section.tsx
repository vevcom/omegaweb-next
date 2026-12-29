import { frontpageClientCapabilities } from '@/capabilities/frontpage/clientCapabilities'
import SpecialCmsParagraph from '@/components/Cms/CmsParagraph/SpecialCmsParagraph'
import SpecialCmsImage from '@/components/Cms/CmsImage/SpecialCmsImage'
import CmsLink from '@/components/Cms/CmsLink/CmsLink'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { frontpageServerCapabilities } from '@/capabilities/frontpage/serverCapabilities'
import { withFallback } from '@/app/ServerPage'
import type {
    SpecialCmsImage as SpecialCmsImageT,
    SpecialCmsLink as SpecialCmsLinkT,
    SpecialCmsParagraph as SpecialCmsParagraphT
} from '@/prisma-generated-pn-types'
import type { ReactNode } from 'react'

type PropTypes = {
    specialCmsImage: SpecialCmsImageT,
    specialCmsParagraph: SpecialCmsParagraphT,
    specialCmsLink: SpecialCmsLinkT,
    position: 'left' | 'right',
    imgWidth: number,
    id?: string,
    children?: ReactNode,
}

async function Section({
    specialCmsImage,
    specialCmsParagraph,
    specialCmsLink,
    position,
    imgWidth,
    id,
    children
}: PropTypes) {
    const cmsLink = await withFallback(
        frontpageServerCapabilities.cmsLinks.read({ params: { special: specialCmsLink } }),
        null,
    )

    // CmsImage's wrapper divs size themselves off the image's intrinsic width rather than off this
    // container, so every wrapper div (at whatever depth) is forced to fill it. They stay absolute
    // rather than height: 100% because this box's height comes from the grid row stretching to the
    // text column, or below the wide layout from its own shape, and Firefox collapses a percentage
    // height against that to 0.
    const imgContainer = (
        <div style={{ width: imgWidth }} className="
            m-4 rounded-round relative overflow-hidden
            mobile:max-w-[50vw]
            [&_div]:absolute [&_div]:top-0 [&_div]:left-0 [&_div]:size-full
            [&_img]:absolute [&_img]:top-0 [&_img]:left-0 [&_img]:size-full [&_img]:object-cover
            max-mobile:row-start-2 max-mobile:row-end-3 max-mobile:w-auto! max-mobile:justify-self-stretch
            max-mobile:aspect-3/2 max-mobile:max-h-[50vh]
        ">
            <SpecialCmsImage
                special={specialCmsImage}
                width={imgWidth}
                readSpecialCmsImage={frontpageServerCapabilities.cmsImages.read}
                capability={ClientCapabilities.bind(
                    ClientCapabilities.under(ClientCapabilities.under(frontpageClientCapabilities, 'cmsImages'), 'update'),
                    {
                        authorizerData: noImagePicked,
                    },
                )}
            />
        </div>
    )
    return (
        <div id={id} className={`
            grid overflow-hidden
            mobile:grid-cols-[auto_auto]
            max-mobile:grid-cols-[minmax(0,1fr)] max-mobile:grid-rows-[auto_auto]
            ${position === 'right'
            ? 'bg-base-100 text-base-content'
            : 'bg-base-300 text-base-content'}
        `}>
            {position === 'left' && imgContainer}
            <div className="
                p-30 h-full flex flex-col justify-center
                max-mobile:p-20 max-mobile:w-screen
                [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mb-2
                [&_p]:text-m [&_p]:leading-[1.7em] [&_p]:mb-2
            ">
                <SpecialCmsParagraph
                    className={position === 'right' ? '[&_:is(h1,h2,h3,h4,h5,h6,p,i)]:text-base-content' : ''}
                    special={specialCmsParagraph}
                    readSpecialCmsParagraph={frontpageServerCapabilities.cmsParagraphs.read}
                    capability={ClientCapabilities.under(
                        ClientCapabilities.under(frontpageClientCapabilities, 'cmsParagraphs'),
                        'updateContent',
                    )}
                />
                {cmsLink && (
                    <CmsLink
                        className="w-30 h-14!"
                        cmsLink={cmsLink}
                        capability={ClientCapabilities.under(
                            ClientCapabilities.under(frontpageClientCapabilities, 'cmsLinks'),
                            'update',
                        )}
                    />
                )}
                {children}
            </div>
            {position === 'right' && imgContainer}
        </div>
    )
}

export default Section
