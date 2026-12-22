'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { UpdateImageSubmitter } from './CmsImageSubmitter'
import type { ExpandedImage } from '@/services/images/subservice/types'

type PropTypes = {
    submitter: Submitter.WithCapability<typeof UpdateImageSubmitter>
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
            submitter={Submitter.bind(submitter, { params: { cmsImageId } })}
            className={className}
            defaultValues={{ imageId: selectedImage.id }}
            submitText="Endre"
            refreshOnSuccess
        />
    )
}
