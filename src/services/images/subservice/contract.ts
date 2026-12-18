import { declaredImageDataFieldSchemas, imageCollectionIdSchema, imageSchemas } from './schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { ExpandedImage } from './types'

/**
 * What an owner of image collections implements: a collection changed and destroyed, images uploaded
 * to it one or many at a time, a page of its images, and an image's meta changed or the image
 * destroyed. A collection and an image are each named by their params, and the owner's ownership
 * check says which are its own.
 */
export const imageCollectionContract = defineSubContract('imageCollection', {
    updateCollection: {
        params: imageSchemas.params.updateCollection,
        data: imageSchemas.data.updateCollection,
    },
    destroyCollection: {
        params: imageSchemas.params.destroyCollection,
    },
    uploadImage: {
        params: imageCollectionIdSchema,
        data: declaredImageDataFieldSchemas.pick({
            imageName: true,
            imageAlt: true,
            imageFile: true,
            imageLicenseId: true,
            imageCredit: true,
        }),
    },
    uploadManyImages: {
        params: imageSchemas.params.uploadManyImages,
        data: imageSchemas.data.uploadManyImages,
    },
    readPageOfImagesInCollection: {
        params: imageSchemas.params.readPageOfImagesInCollection,
        returns: returns<ExpandedImage[]>(),
    },
    updateImageMeta: {
        params: imageSchemas.params.updateImageMeta,
        data: imageSchemas.data.updateImageMeta,
    },
    destroyImage: {
        params: imageSchemas.params.destroyImage,
    },
})
