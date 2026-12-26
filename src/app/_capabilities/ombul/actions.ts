'use server'
import { ombulOperations } from '@/services/ombul/operations'
import { makeAction } from '@/services/serverAction'

export const createOmbulAction = makeAction(ombulOperations.create)
export const updateOmbulAction = makeAction(ombulOperations.update)
export const updateOmbulFileAction = makeAction(ombulOperations.updateFile)
export const updateOmbulCoverImageAction = makeAction(ombulOperations.updateCoverImage)
export const destroyOmbulAction = makeAction(ombulOperations.destroy)
export const updateOmbulParagraphContentAction = makeAction(ombulOperations.updateParagraphContent)

export const readOmbulCoverCollectionAction = makeAction(ombulOperations.imageCollection.readCollection)
export const readPageOfImagesInOmbulCoverCollectionAction =
    makeAction(ombulOperations.imageCollection.readPageOfImagesInCollection)
