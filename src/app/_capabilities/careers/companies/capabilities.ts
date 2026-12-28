import {
    createCompanyAction,
    destroyCompanyAction,
    readCompanyPageAction,
    readPageOfImagesInCompanyLogoCollectionAction,
    updateCompanyAction,
    updateCompanyLogoAction,
    updateCompanyNameAction,
    updateCompanySocialIconsAction,
    updateCompanySponsorTierAction,
} from './actions'
import { companyContract } from '@/services/careers/companies/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const companyCapabilities = defineCapabilities(companyContract, {
    create: createCompanyAction,
    readPage: readCompanyPageAction,
    update: updateCompanyAction,
    updateName: updateCompanyNameAction,
    updateSponsorTier: updateCompanySponsorTierAction,
    updateLogo: updateCompanyLogoAction,
    updateSocialIcons: updateCompanySocialIconsAction,
    destroy: destroyCompanyAction,
    imageCollection: {
        readPageOfImagesInCollection: readPageOfImagesInCompanyLogoCollectionAction,
    },
})
