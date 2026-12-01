'use server'
import { flairOperations } from '@/services/flairs/operations'
import { makeAction } from '@/services/serverAction'

export const createFlairAction = makeAction(flairOperations.create)
export const updateFlairAction = makeAction(flairOperations.update)
export const updateFlairImageAction = makeAction(flairOperations.updateImage)
export const destroyFlairAction = makeAction(flairOperations.destroy)

export const assignFlairToUserAction = makeAction(flairOperations.assignToUser)
export const unAssignFlairToUserAction = makeAction(flairOperations.unAssignToUser)

export const reorderFlairsAction = makeAction(flairOperations.reorder)

export const readFlairImageCollectionAction = makeAction(flairOperations.imageCollection.readCollection)
export const readPageOfImagesInFlairImageCollectionAction =
    makeAction(flairOperations.imageCollection.readPageOfImagesInCollection)
