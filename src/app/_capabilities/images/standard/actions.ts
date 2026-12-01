'use server'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { makeAction } from '@/services/serverAction'

export const readAllStandardImagesAction = makeAction(standardImageCollectionOperations.readAllStandardImages)

export const readStandardImageCollectionAction =
    makeAction(standardImageCollectionOperations.imageCollection.readCollection)
export const readPageOfImagesInStandardImageCollectionAction =
    makeAction(standardImageCollectionOperations.imageCollection.readPageOfImagesInCollection)
