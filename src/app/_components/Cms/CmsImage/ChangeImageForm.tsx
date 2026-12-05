'use client'
import { Form } from '@/components/Form/Declared/Form'
import type { CmsImageSubmitter } from './CmsImageSubmitter'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { Rule } from '@/services/serviceContract'

type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    submitter: Form.BoundSubmitters<CmsImageSubmitter<EntryRule, ImplementationParams>>
    cmsImageId: number
    selectedImage: ExpandedImage
    className?: string
}

export default function ChangeImageForm<EntryRule extends Rule, ImplementationParams>({
    submitter,
    cmsImageId,
    selectedImage,
    className,
}: PropTypes<EntryRule, ImplementationParams>) {
    return (
        <Form.Form
            submitter={submitter}
            className={className}
            params={{ cmsImageId }}
            defaultValues={{ imageId: selectedImage.id }}
            submitText="Endre"
            refreshOnSuccess
        />
    )
}
