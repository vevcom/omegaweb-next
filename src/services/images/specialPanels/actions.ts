'use server'

import { specialImagePanelOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const readOmbulCoversCollectionAction =
    makeAction(specialImagePanelOperations.OMBULCOVERS.readCollection)
export const readImagesPageInOmbulCoversCollectionAction =
    makeAction(specialImagePanelOperations.OMBULCOVERS.readPageOfImagesInCollection)

export const readCommitteeLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMMITTEELOGOS.readCollection)
export const readImagesPageInCommitteeLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMMITTEELOGOS.readPageOfImagesInCollection)

export const readProfileImagesCollectionAction =
    makeAction(specialImagePanelOperations.PROFILEIMAGES.readCollection)
export const readImagesPageInProfileImagesCollectionAction =
    makeAction(specialImagePanelOperations.PROFILEIMAGES.readPageOfImagesInCollection)

export const readStandardImagesCollectionAction =
    makeAction(specialImagePanelOperations.STANDARDIMAGES.readCollection)
export const readImagesPageInStandardImagesCollectionAction =
    makeAction(specialImagePanelOperations.STANDARDIMAGES.readPageOfImagesInCollection)

export const readCompanyLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMPANYLOGOS.readCollection)
export const readImagesPageInCompanyLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMPANYLOGOS.readPageOfImagesInCollection)
