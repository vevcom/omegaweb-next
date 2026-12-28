import { adminOrCompanyAdmin, canReadCompanies, companyAuth } from './auth'
import { companyDataFieldSchemas, companyParamsFieldSchemas } from './schemas'
import { categorySearchContract } from '@/services/search/contract'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { socialIconsContract } from '@/services/socialIcons/contract'
import { defineContract } from '@/services/serviceContract'

const id = companyParamsFieldSchemas.pick({ id: true })

export const companyContract = defineContract('companies', {
    create: {
        data: companyDataFieldSchemas.pick({
            name: true,
            description: true,
        }),
        authorizer: Require.permission('COMPANY_ADMIN'),
    },
    readSponsors: {
        authorizer: Require.nothing(),
    },
    read: {
        params: id,
        authorizer: Require.permission('COMPANY_USE').or().companyMember(),
    },
    readPage: {
        params: readPageInputSchemaObject(
            companyParamsFieldSchemas.pick({ id: true, sponsorTier: true }),
            companyParamsFieldSchemas.pick({
                name: true,
            }),
        ),
        authorizer: canReadCompanies,
    },
    search: categorySearchContract.search.implement({ authorizer: Require.permission('COMPANY_USE') }),
    update: {
        params: id,
        data: companyDataFieldSchemas.partial().pick({
            description: true,
            website: true,
        }),
        authorizer: adminOrCompanyAdmin,
    },
    updateName: {
        params: id,
        data: companyDataFieldSchemas.pick({
            name: true,
        }),
        authorizer: Require.permission('COMPANY_ADMIN'),
    },
    updateSponsorTier: {
        params: id,
        data: companyDataFieldSchemas.pick({
            sponsorTier: true,
        }),
        authorizer: Require.permission('COMPANY_ADMIN'),
    },
    updateLogo: {
        params: id,
        data: companyDataFieldSchemas.pick({
            imageFile: true,
        }),
        authorizer: adminOrCompanyAdmin,
    },
    updateSocialIcons: socialIconsContract.update.implement({
        implementationParams: companyParamsFieldSchemas.pick({ companyId: true }),
        authorizer: adminOrCompanyAdmin,
    }),
    destroy: {
        params: id,
        authorizer: Require.permission('COMPANY_ADMIN'),
    },
    imageCollection: specialCollectionContract.implement({ authorizers: companyAuth.imageCollection }),
})
