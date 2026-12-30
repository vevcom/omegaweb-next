import CmsImageEditorServer from './CmsImageEditorServer'
import Image from '@/components/Image/Image'
import StandardImageServer from '@/components/Image/StandardImageServer'
import type { OwnCollection } from './CmsImageEditor'
import type { cmsImageContract } from '@/cms/images/contract'
import type { ExpandedCmsImage } from '@/cms/images/types'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { PropTypes as ImagePropTypes } from '@/components/Image/Image'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type React from 'react'

export type PropTypes =
    & Omit<ImagePropTypes, 'className' | 'image' | 'children'>
    & {
        cmsImage: ExpandedCmsImage,
        /** Shown in place of the DEFAULT_IMAGE while none is chosen. The editor does not take it as the one chosen. */
        fallbackImage?: ExpandedImage | null,
        /** The owner's capability of the image, which saves it and decides who may. */
        capability: ClientCapabilities.Of<typeof cmsImageContract.update>,
        /** Given, the image is picked from this collection alone, or uploaded into it. */
        ownCollection?: OwnCollection,
        children?: React.ReactNode
        className?: string
        classNameImage?: string
        disableEditor?: boolean
    }

/**
 * A function to display a cms image with image relation. If the cms image has no image, the
 * DEFAULT_IMAGE standard image is displayed in its place instead. The editor is shown regardless -
 * CmsImageEditor accepts a null image, treating that as the user choosing an image for the first
 * time.
 * @param cmsImage - the cms image to display with image relation
 * @param children - the children to display besides image
 * @returns
 */
export default function CmsImage({
    cmsImage,
    fallbackImage,
    capability,
    ownCollection,
    children,
    className = '',
    classNameImage,
    disableEditor = false,
    ...props
}: PropTypes) {
    const image = cmsImage.image ?? fallbackImage
    return (
        <div className={`
            relative isolate table
            ${className}
        `}>
            {!disableEditor && (
                <CmsImageEditorServer cmsImage={cmsImage} capability={capability} ownCollection={ownCollection} />
            )}
            <div className="absolute top-0 left-0 w-full h-full flex">{children}</div>
            {image ? (
                <Image className={classNameImage} image={image} {...props}/>
            ) : (
                <StandardImageServer standardImage="DEFAULT_IMAGE" className={classNameImage} {...props}/>
            )}
        </div>
    )
}
