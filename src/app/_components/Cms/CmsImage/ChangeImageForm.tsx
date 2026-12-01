'use client'
import { ImageField, ImageSubSubmitter } from './imageSubSubmitter'
import Form from '@/components/Form/Form'
import { configureAction } from '@/services/configureAction'
import type { ExpandedImage } from '@/services/images/subservice/types'
import type { UpdateCmsImageAction } from '@/cms/images/types'

type PropTypes = {
    cmsImageId: number
    selectedImage: ExpandedImage
    className?: string
    /** The owner's action, for an owner not in the contract form. Left out, an owner's submitter around the image saves. */
    updateCmsImageAction?: UpdateCmsImageAction
}

export default function ChangeImageForm({ cmsImageId, selectedImage, className, updateCmsImageAction }: PropTypes) {
    const popUpKey = `EditCmsImage${cmsImageId}`
    if (!updateCmsImageAction) {
        return (
            <ImageSubSubmitter
                className={className}
                params={{ cmsImageId }}
                defaultValues={{ imageId: selectedImage.id }}
                closePopUpOnSuccess={popUpKey}
                submitText="Endre"
                refreshOnSuccess
            >
                <ImageField kind="hidden" name="imageId" label="Bilde" />
            </ImageSubSubmitter>
        )
    }
    return (
        <Form
            className={className}
            closePopUpOnSuccess={popUpKey}
            action={
                configureAction(
                    updateCmsImageAction,
                    { params: { cmsImageId } }
                ).bind(null, { data: { imageId: selectedImage.id } })
            }
            submitText="Endre"
            refreshOnSuccess
        />
    )
}
