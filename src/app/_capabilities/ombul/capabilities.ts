import {
    createOmbulAction,
    destroyOmbulAction,
    readOmbulCoverCollectionAction,
    readPageOfImagesInOmbulCoverCollectionAction,
    updateOmbulAction,
    updateOmbulCoverImageAction,
    updateOmbulFileAction,
    updateOmbulParagraphContentAction,
} from './actions'
import { ombulContract } from '@/services/ombul/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const ombulCapabilities = defineCapabilities(ombulContract, {
    create: createOmbulAction,
    update: updateOmbulAction,
    updateFile: updateOmbulFileAction,
    updateCoverImage: updateOmbulCoverImageAction,
    destroy: destroyOmbulAction,
    updateParagraphContent: updateOmbulParagraphContentAction,
    imageCollection: {
        readCollection: readOmbulCoverCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInOmbulCoverCollectionAction,
    },
})
