'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { companyOperations } from '@/services/careers/companies/operations'

export const createCompanyAction = makeAction(companyOperations.create)

export const readCompanyPageAction = makeAction(companyOperations.readPage)

export const updateCompanyAction = makeAction(companyOperations.update)

export const updateCompanyNameAction = makeAction(companyOperations.updateName)

export const updateCompanySponsorTierAction = makeAction(companyOperations.updateSponsorTier)

export const updateCompanyLogoAction = makeAction(companyOperations.updateLogo)

export const updateCompanySocialIconsAction = makeAction(companyOperations.updateSocialIcons)

export const destroyCompanyAction = makeAction(companyOperations.destroy)

export const readPageOfImagesInCompanyLogoCollectionAction =
    makeAction(companyOperations.imageCollection.readPageOfImagesInCollection)
