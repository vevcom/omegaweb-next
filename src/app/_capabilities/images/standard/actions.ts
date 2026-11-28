'use server'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { makeAction } from '@/services/serverAction'

export const readPageOfImagesInStandardImageCollectionAction =
    makeAction(standardImageCollectionOperations.imageCollection.readPageOfImagesInCollection)
