import {
    assignFlairToUserAction,
    createFlairAction,
    decreaseFlairRankAction,
    destroyFlairAction,
    increaseFlairRankAction,
    readFlairImageCollectionAction,
    readPageOfImagesInFlairImageCollectionAction,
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
    increaseRank: increaseFlairRankAction,
    decreaseRank: decreaseFlairRankAction,
    imageCollection: {
        readCollection: readFlairImageCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInFlairImageCollectionAction,
    },
})
