import { readPageOfImagesInStandardImageCollectionAction } from './actions'
import { standardImageCollectionContract } from '@/services/images/standard/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const standardImageCollectionCapabilities = defineCapabilities(standardImageCollectionContract, {
    imageCollection: {
        readPageOfImagesInCollection: readPageOfImagesInStandardImageCollectionAction,
    },
})
