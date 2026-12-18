'use client'
import { ImageField, ImageSubSubmitter } from './imageSubSubmitter'
import type { ExpandedImage } from '@/services/images/subservice/types'

type PropTypes = {
    cmsImageId: number
    selectedImage: ExpandedImage
    className?: string
}

export default function ChangeImageForm({ cmsImageId, selectedImage, className }: PropTypes) {
    return (
        <ImageSubSubmitter
            className={className}
            params={{ cmsImageId }}
            defaultValues={{ imageId: selectedImage.id }}
            submitText="Endre"
            refreshOnSuccess
        >
            <ImageField kind="hidden" name="imageId" label="Bilde" />
        </ImageSubSubmitter>
    )
}
