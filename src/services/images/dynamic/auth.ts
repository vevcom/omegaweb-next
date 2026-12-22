import { Require } from '@/auth/authorizer/Require'

/**
 * An image collection's admin level decides who may edit, destroy or administrate it (and its
 * images), its regular level who may merely see it. IMAGE_ADMIN bypasses both for every collection.
 * Both still need `{ visibility: DoubleLevelVisibilityMatrix }` supplied via `.data()`.
 */
export const regularLevel = Require.permission('IMAGE_ADMIN').or().levelOfDoubleVisibility({ level: 'REGULAR' })
export const adminLevel = Require.permission('IMAGE_ADMIN').or().levelOfDoubleVisibility({ level: 'ADMIN' })

/**
 * The authorizers of the dynamic collections' implementation of `imageCollectionContract`, kept here since
 * `cms/images/auth.ts` reads who administrates a collection by `updateCollection`.
 */
export const dynamicImageAuth = {
    imageCollection: {
        updateCollection: adminLevel,
        destroyCollection: adminLevel,
        uploadImage: adminLevel,
        uploadManyImages: adminLevel,
        readPageOfImagesInCollection: regularLevel,
        updateImageMeta: adminLevel,
        destroyImage: adminLevel,
    },
} as const
