import {
    imagePageParamsSchema,
    imageParamsFieldSchemas,
    imageUploadDataSchema,
} from '@/services/images/subservice/schemas'
import { defineSubContract, returns } from '@/services/serviceContract'
import type { ExpandedImage, ExpandedImageCollection } from '@/services/images/subservice/types'

/**
 * What the owner of a special image collection implements: the reads of its image panel, the
 * collection and a page of its images. The owner's authorizer for them is who may look through the
 * collection, and so administrates it when an image of it is linked into a cms image.
 */
export const specialCollectionContract = defineSubContract('specialCollection', {
    readCollection: {
        returns: returns<ExpandedImageCollection>(),
    },
    readPageOfImagesInCollection: {
        params: imagePageParamsSchema,
        returns: returns<ExpandedImage[]>(),
    },
})

/** What `implementSpecialCollection` makes for each owner, closing over its special and its config. */
export const specialCollectionInternalContract = defineSubContract('specialCollectionInternal', {
    read: {},
    generateFromConfig: {},
    uploadImage: { data: imageUploadDataSchema },
    destroyImage: { params: imageParamsFieldSchemas.pick({ imageId: true }) },
})
