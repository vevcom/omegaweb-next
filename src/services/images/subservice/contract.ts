import { declaredImageDataFieldSchemas, imageCollectionIdSchema, imageSchemas } from './schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import { z } from 'zod'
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
        params: imageCollectionIdSchema,
        data: declaredImageDataFieldSchemas.pick({
            imageFiles: true,
            imageLicenseId: true,
            useFileName: true,
        }).extend({
            // An empty credit is stored as none; the single upload stores it empty.
            imageCredit: z.string().optional().transform(credit => credit || undefined),
        }),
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
