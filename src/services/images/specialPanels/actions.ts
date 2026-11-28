'use server'

import { specialImagePanelOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const readImagesPageInFlairImagesCollectionAction =
    makeAction(specialImagePanelOperations.FLAIRIMAGES.readPageOfImagesInCollection)

export const readImagesPageInOmbulCoversCollectionAction =
    makeAction(specialImagePanelOperations.OMBULCOVERS.readPageOfImagesInCollection)

export const readImagesPageInCommitteeLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMMITTEELOGOS.readPageOfImagesInCollection)

export const readImagesPageInProfileImagesCollectionAction =
    makeAction(specialImagePanelOperations.PROFILEIMAGES.readPageOfImagesInCollection)

export const readImagesPageInStandardImagesCollectionAction =
    makeAction(specialImagePanelOperations.STANDARDIMAGES.readPageOfImagesInCollection)

export const readImagesPageInPromoImagesCollectionAction =
    makeAction(specialImagePanelOperations.PROMOIMAGES.readPageOfImagesInCollection)

export const readImagesPageInCareerTeamImagesCollectionAction =
    makeAction(specialImagePanelOperations.CAREERTEAMIMAGES.readPageOfImagesInCollection)

export const readImagesPageInCompanyLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMPANYLOGOS.readPageOfImagesInCollection)
