import {
    createCareersTeamPersonAction,
    destroyCareersTeamPersonAction,
    moveCareersTeamPersonAction,
    readCareerTeamImageCollectionAction,
    readPageOfImagesInCareerTeamImageCollectionAction,
    updateCareersTeamPersonAction,
    updateCareersTeamPersonImageAction,
} from './actions'
import { careersTeamPersonContract } from '@/services/careers/team/persons/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const careersTeamPersonCapabilities = defineCapabilities(careersTeamPersonContract, {
    create: createCareersTeamPersonAction,
    update: updateCareersTeamPersonAction,
    move: moveCareersTeamPersonAction,
    destroy: destroyCareersTeamPersonAction,
    updateImage: updateCareersTeamPersonImageAction,
    imageCollection: {
        readCollection: readCareerTeamImageCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInCareerTeamImageCollectionAction,
    },
})
