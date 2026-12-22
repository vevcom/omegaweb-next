import { committeeClientCapabilities } from '@/capabilities/groups/committees/clientCapabilities'
import CommitteeLogo from '@/components/Committee/CommitteeLogo/CommitteeLogo'
import CmsImage from '@/cms/CmsImage/CmsImage'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import type { ReactNode } from 'react'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { ExpandedCmsImage } from '@/cms/images/types'

type PropTypes = {
    children?: ReactNode
    logoImage: ExpandedImage
    coverImage: ExpandedCmsImage
    grayScale?: boolean,
    shortName: string
    groupId: number
    pensioned: boolean
}
export default function CommitteeImage({
    children,
    logoImage,
    coverImage,
    shortName,
    groupId,
    pensioned,
    grayScale = false
}: PropTypes) {
    return (
        <div className="
            flex items-stretch gap-2 w-full mb-2
            max-mobile:relative max-mobile:h-[180px] max-mobile:bg-base-100 max-mobile:rounded-round
            max-mobile:overflow-hidden
        ">
            <div className="
                shrink-0 flex items-center justify-center bg-base-100 rounded-round p-4
                max-mobile:relative max-mobile:z-1 max-mobile:m-auto max-mobile:bg-base-100/70 max-mobile:p-2
                max-mobile:pointer-events-none
                max-mobile:[&>*]:w-[120px]!
            ">
                <CommitteeLogo
                    className={grayScale ? 'grayscale brightness-50 contrast-150' : ''}
                    logoImage={logoImage}
                    width={200}
                />
            </div>
            <div className="
                relative flex-1 min-w-0 h-80 bg-base-100 rounded-round overflow-hidden
                max-mobile:absolute max-mobile:inset-0 max-mobile:h-auto max-mobile:rounded-none
            ">
                <CmsImage
                    className="
                        absolute! inset-0 w-full! h-full!
                        [&>*]:absolute [&>*]:inset-0 [&>*]:w-full! [&>*]:h-full!
                        [&>*_div]:w-full! [&>*_div]:h-full!
                        [&>*_img]:w-full! [&>*_img]:h-full! [&>*_img]:object-cover [&>*_img]:object-center
                    "
                    cmsImage={coverImage}
                    width={600}
                    sizes="100vw"
                    capability={ClientCapabilities.bind(
                        ClientCapabilities.under(
                            ClientCapabilities.under(committeeClientCapabilities, 'article'),
                            'coverImage',
                        ),
                        {
                            implementationParams: { shortName },
                            authorizerData: { groupId, pensioned, ...noImagePicked },
                        },
                    )}
                />
            </div>
            <div className="relative">
                {children}
            </div>
        </div>
    )
}

