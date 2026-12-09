'use server'
import { makeAction } from '@/services/serverAction'
import { companyOperations } from '@/services/careers/companies/operations'

export const readCompanyPageAction = makeAction(companyOperations.readPage)

export const readCompanyLogoCollectionAction = makeAction(companyOperations.imageCollection.readCollection)
export const readPageOfImagesInCompanyLogoCollectionAction =
    makeAction(companyOperations.imageCollection.readPageOfImagesInCollection)
