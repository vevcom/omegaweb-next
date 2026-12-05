import CmsImageEditor from './CmsImageEditor'
import Image from '@/components/Image/Image'
import StandardImageClient from '@/components/Image/StandardImageClient'
import type { CmsImageSubmitter } from './CmsImageSubmitter'
import type { ExpandedCmsImage } from '@/cms/images/types'
import type { PropTypes as ImagePropTypes } from '@/components/Image/Image'
import type { Form } from '@/components/Form/Declared/Form'
import type { Rule } from '@/services/serviceContract'
import type React from 'react'

export type PropTypes<EntryRule extends Rule, ImplementationParams> =
    & Omit<ImagePropTypes, 'className' | 'image' | 'children'>
    & {
        cmsImage: ExpandedCmsImage,
        /** The owner's submitter of the image, which saves it and decides who may. */
        submitter: Form.BoundSubmitters<CmsImageSubmitter<EntryRule, ImplementationParams>>,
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
export default function CmsImage<EntryRule extends Rule, ImplementationParams>({
    cmsImage,
    submitter,
    children,
    className = '',
    classNameImage,
    disableEditor = false,
    ...props
}: PropTypes<EntryRule, ImplementationParams>) {
    return (
        <div className={`
            relative isolate table
            ${className}
        `}>
            {!disableEditor && <CmsImageEditor cmsImage={cmsImage} submitter={submitter} />}
            <div className="absolute top-0 left-0 w-full h-full flex">{children}</div>
            {cmsImage.image ? (
                <Image className={classNameImage} image={cmsImage.image} {...props}/>
            ) : (
                <StandardImageClient standardImage="DEFAULT_IMAGE" className={classNameImage} {...props}/>
            )}
        </div>
    )
}
