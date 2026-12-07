'use client'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { UpdateImageSubSubmitter } from './CmsImageSubmitter'
import type { ExpandedImage } from '@/services/images/subservice/types'

type PropTypes = {
    submitter: Form.Implemented<typeof UpdateImageSubSubmitter>
    cmsImageId: number
    selectedImage: ExpandedImage
    className?: string
}

export default function ChangeImageForm({
    submitter,
    cmsImageId,
    selectedImage,
    className,
}: PropTypes) {
    return (
        <Form.Form
            submitter={Form.bind(submitter, { params: { cmsImageId } })}
            className={className}
            defaultValues={{ imageId: selectedImage.id }}
            submitText="Endre"
            refreshOnSuccess
        />
    )
}
