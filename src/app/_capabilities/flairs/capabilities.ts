import {
    assignFlairToUserAction,
    createFlairAction,
    destroyFlairAction,
    readFlairImageCollectionAction,
    readPageOfImagesInFlairImageCollectionAction,
    reorderFlairsAction,
    unAssignFlairToUserAction,
    updateFlairAction,
    updateFlairImageAction,
} from './actions'
import { flairContract } from '@/services/flairs/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const flairCapabilities = defineCapabilities(flairContract, {
    create: createFlairAction,
    update: updateFlairAction,
    updateImage: updateFlairImageAction,
    destroy: destroyFlairAction,
    assignToUser: assignFlairToUserAction,
    unAssignToUser: unAssignFlairToUserAction,
    reorder: reorderFlairsAction,
    imageCollection: {
        readCollection: readFlairImageCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInFlairImageCollectionAction,
    },
})
