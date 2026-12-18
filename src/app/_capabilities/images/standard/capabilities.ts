import { readPageOfImagesInStandardImageCollectionAction, readStandardImageCollectionAction } from './actions'
import { standardImageCollectionContract } from '@/services/images/standard/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const standardImageCollectionCapabilities = defineCapabilities(standardImageCollectionContract, {
    imageCollection: {
        readCollection: readStandardImageCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInStandardImageCollectionAction,
    },
})
