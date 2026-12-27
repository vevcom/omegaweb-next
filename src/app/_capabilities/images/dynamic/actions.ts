'use server'
import { dynamicImageOperations } from '@/services/images/dynamic/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const readDynamicImageCollectionsPageAction = makeAction(dynamicImageOperations.readCollectionPage)
export const createDynamicImageCollectionAction = makeAction(dynamicImageOperations.createCollection)

export const updateDynamicImageCollectionRegularLevelVisibilityAction =
    makeAction(dynamicImageOperations.visibility.updateRegularLevel)
export const updateDynamicImageCollectionAdminLevelVisibilityAction =
    makeAction(dynamicImageOperations.visibility.updateAdminLevel)

export const updateDynamicImageCollectionAction = makeAction(dynamicImageOperations.imageCollection.updateCollection)
export const destroyDynamicImageCollectionAction = makeAction(dynamicImageOperations.imageCollection.destroyCollection)
export const uploadImageToDynamicCollectionAction = makeAction(dynamicImageOperations.imageCollection.uploadImage)
export const uploadManyImagesToDynamicCollectionAction =
    makeAction(dynamicImageOperations.imageCollection.uploadManyImages)
export const readImagesPageInDynamicCollectionAction =
    makeAction(dynamicImageOperations.imageCollection.readPageOfImagesInCollection)
export const updateImageMetaInDynamicCollectionAction =
    makeAction(dynamicImageOperations.imageCollection.updateImageMeta)
export const destroyImageInDynamicCollectionAction = makeAction(dynamicImageOperations.imageCollection.destroyImage)
