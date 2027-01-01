import {
    checkNamesFromFiles,
    imageCollectionIdOrNameSchema,
    imageCollectionIdSchema,
    imageDataFieldSchemas,
    imagePageParamsSchema,
    imageParamsFieldSchemas,
    imageUploadDataSchema,
} from './schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import { z } from 'zod'
import type { ExpandedImage } from './types'

const imageId = imageParamsFieldSchemas.pick({ imageId: true })

/**
 * What an owner of image collections implements: a collection changed and destroyed, images uploaded
 * to it one or many at a time, a page of its images, and an image's meta changed or the image
 * destroyed. A collection and an image are each named by their params, and the owner's ownership
 * check says which are its own.
 */
export const imageCollectionContract = defineSubContract('imageCollection', {
    updateCollection: {
        params: imageCollectionIdSchema,
        data: imageDataFieldSchemas.partial().pick({
            collectionName: true,
            collectionDescription: true,
            coverImageId: true,
        }),
    },
    destroyCollection: {
        params: imageCollectionIdSchema,
    },
    uploadImage: {
        params: imageCollectionIdSchema,
        data: imageUploadDataSchema,
    },
    uploadManyImages: {
        params: imageCollectionIdSchema,
        data: imageDataFieldSchemas.pick({
            imageFiles: true,
            imageLicenseId: true,
            useFileName: true,
        }).extend({
            // An empty credit is stored as none; the single upload stores it empty.
            imageCredit: z.string().optional().transform(credit => credit || undefined),
        }).superRefine(checkNamesFromFiles),
    },
    readPageOfImagesInCollection: {
        params: imagePageParamsSchema.merge(imageCollectionIdSchema),
        returns: returns<ExpandedImage[]>(),
    },
    updateImageMeta: {
        params: imageId,
        data: imageDataFieldSchemas.partial().pick({
            imageName: true,
            imageAlt: true,
            imageLicenseId: true,
            imageCredit: true,
        }),
    },
    destroyImage: {
        params: imageId,
    },
})

export const imageCollectionInternalContract = defineSubContract('imageCollectionInternal', {
    uploadImage: {
        params: imageCollectionIdOrNameSchema.and(
            imageParamsFieldSchemas.pick({ uploadAsStandardImage: true, allowedExtensions: true })
        ),
        data: imageUploadDataSchema,
    },
    storeImages: {
        params: imageParamsFieldSchemas.pick({ allowedExtensions: true }).extend({ refusalNamesFile: z.boolean() }),
        data: z.object({ images: z.array(imageUploadDataSchema) }),
    },
    replaceImageFile: {
        params: imageParamsFieldSchemas.pick({ imageId: true, allowedExtensions: true }),
        data: imageDataFieldSchemas.pick({ imageFile: true }),
    },
    processImageVariants: { params: imageId },
    readCollectionOfImage: { params: imageId },
})
