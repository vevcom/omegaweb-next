'use server'

import { specialImagePanelOperations } from './operations'
import { makeAction } from '@/services/serverAction'

export const readProfileImagesCollectionAction =
    makeAction(specialImagePanelOperations.PROFILEIMAGES.readCollection)
export const readImagesPageInProfileImagesCollectionAction =
    makeAction(specialImagePanelOperations.PROFILEIMAGES.readPageOfImagesInCollection)

export const readCompanyLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMPANYLOGOS.readCollection)
export const readImagesPageInCompanyLogosCollectionAction =
    makeAction(specialImagePanelOperations.COMPANYLOGOS.readPageOfImagesInCollection)
