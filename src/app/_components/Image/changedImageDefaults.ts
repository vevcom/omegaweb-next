import type { ExpandedImage } from '@/services/images/subservice/types'

/**
 * What a form that changes an image starts from: the texts of the image it changes, or none when there is no image yet.
 * The credit and the license belong to the picture that is replaced, so they start empty.
 */
export function changedImageDefaults(image: Pick<ExpandedImage, 'name' | 'alt'> | null) {
    return { imageName: image?.name, imageAlt: image?.alt, imageLicenseId: null }
}
