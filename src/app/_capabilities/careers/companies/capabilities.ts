import {
    readCompanyLogoCollectionAction,
    readCompanyPageAction,
    readPageOfImagesInCompanyLogoCollectionAction,
} from './actions'
import { companyContract } from '@/services/careers/companies/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const companyCapabilities = defineCapabilities(companyContract, {
    readPage: readCompanyPageAction,
    imageCollection: {
        readCollection: readCompanyLogoCollectionAction,
        readPageOfImagesInCollection: readPageOfImagesInCompanyLogoCollectionAction,
    },
})
