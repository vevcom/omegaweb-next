'use server'
import { careersTeamPersonOperations } from '@/services/careers/team/persons/operations'
import { makeAction } from '@/services/serverAction'

export const createCareersTeamPersonAction = makeAction(careersTeamPersonOperations.create)
export const updateCareersTeamPersonAction = makeAction(careersTeamPersonOperations.update)
export const moveCareersTeamPersonAction = makeAction(careersTeamPersonOperations.move)
export const destroyCareersTeamPersonAction = makeAction(careersTeamPersonOperations.destroy)
export const updateCareersTeamPersonImageAction = makeAction(careersTeamPersonOperations.updateImage)

export const readCareerTeamImageCollectionAction =
    makeAction(careersTeamPersonOperations.imageCollection.readCollection)
export const readPageOfImagesInCareerTeamImageCollectionAction =
    makeAction(careersTeamPersonOperations.imageCollection.readPageOfImagesInCollection)
