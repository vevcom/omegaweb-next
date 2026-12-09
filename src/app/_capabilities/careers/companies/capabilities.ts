import {
    createCompanyAction,
    destroyCompanyAction,
    readCompanyLogoCollectionAction,
    readCompanyPageAction,
    readPageOfImagesInCompanyLogoCollectionAction,
    updateCompanyAction,
    updateCompanyLogoAction,
    updateCompanyNameAction,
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
    destroy: destroyCompanyAction,
    imageCollection: {
        readCollection: readCompanyLogoCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInCompanyLogoCollectionAction,
    },
})
