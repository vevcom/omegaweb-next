import {
    createDynamicImageCollectionAction,
    destroyDynamicImageCollectionAction,
    destroyImageInDynamicCollectionAction,
    readDynamicImageCollectionsPageAction,
    readImagesPageInDynamicCollectionAction,
    updateDynamicImageCollectionAction,
    updateDynamicImageCollectionAdminLevelVisibilityAction,
    updateDynamicImageCollectionRegularLevelVisibilityAction,
    updateImageMetaInDynamicCollectionAction,
    uploadImageToDynamicCollectionAction,
    uploadManyImagesToDynamicCollectionAction,
} from './actions'
import { dynamicImageContract } from '@/services/images/dynamic/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const dynamicImageCapabilities = defineCapabilities(dynamicImageContract, {
    readCollectionPage: readDynamicImageCollectionsPageAction,
    createCollection: createDynamicImageCollectionAction,
    visibility: {
        updateRegularLevel: updateDynamicImageCollectionRegularLevelVisibilityAction,
        updateAdminLevel: updateDynamicImageCollectionAdminLevelVisibilityAction,
    },
    imageCollection: {
        updateCollection: updateDynamicImageCollectionAction,
        destroyCollection: destroyDynamicImageCollectionAction,
        uploadImage: uploadImageToDynamicCollectionAction,
        uploadManyImages: uploadManyImagesToDynamicCollectionAction,
        readPageOfImagesInCollection: readImagesPageInDynamicCollectionAction,
        updateImageMeta: updateImageMetaInDynamicCollectionAction,
        destroyImage: destroyImageInDynamicCollectionAction,
    },
})
