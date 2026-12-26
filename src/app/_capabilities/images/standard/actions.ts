'use server'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const readPageOfImagesInStandardImageCollectionAction =
    makeAction(standardImageCollectionOperations.imageCollection.readPageOfImagesInCollection)
