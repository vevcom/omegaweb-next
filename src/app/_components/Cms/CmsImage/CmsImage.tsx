import CmsImageEditor from './CmsImageEditor'
import Image from '@/components/Image/Image'
import StandardImageClient from '@/components/Image/StandardImageClient'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import type { ExpandedCmsImage, UpdateCmsImageAction } from '@/cms/images/types'
import type { PropTypes as ImagePropTypes } from '@/components/Image/Image'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type React from 'react'

export type PropTypes = ImageProps & OwnerNotMoved

type ImageProps = Omit<ImagePropTypes, 'className' | 'image' | 'children'> & {
    cmsImage: ExpandedCmsImage,
    children?: React.ReactNode
    className?: string
    classNameImage?: string
    disableEditor?: boolean
}

/**
 * An owner in the contract form places its submitter around the image, which saves it and decides who
 * may. An owner not yet moved gives its action, and what it allows.
 */
type OwnerNotMoved =
    | { updateCmsImageAction: UpdateCmsImageAction, allowed: AllowedCapabilities<'edit'> }
    | { updateCmsImageAction?: undefined, allowed?: undefined }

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
    updateCmsImageAction,
    allowed,
    children,
    className = '',
    classNameImage,
    disableEditor = false,
    ...props
}: PropTypes) {
    return (
        <div className={`
            relative isolate table
            ${className}
        `}>
            {!disableEditor && (updateCmsImageAction ? <CmsImageEditor
                cmsImage={cmsImage}
                updateCmsImageAction={updateCmsImageAction}
                allowed={allowedToJsObject(allowed)}
            /> : <CmsImageEditor cmsImage={cmsImage} />)}
            <div className="absolute top-0 left-0 w-full h-full flex">{children}</div>
            {cmsImage.image ? (
                <Image className={classNameImage} image={cmsImage.image} {...props}/>
            ) : (
                <StandardImageClient standardImage="DEFAULT_IMAGE" className={classNameImage} {...props}/>
            )}
        </div>
    )
}
