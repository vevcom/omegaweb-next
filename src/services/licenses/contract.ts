import { licenseDataFieldSchemas, licenseParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const license = licenseDataFieldSchemas.pick({
    name: true,
    link: true,
})

const licenseId = licenseParamsFieldSchemas.pick({
    id: true,
})

const standardLicenseName = licenseParamsFieldSchemas.pick({ standardLicenseName: true })

export const licenseContract = defineContract('licenses', {
    create: {
        data: license,
        authorizer: Require.permission('LICENSE_ADMIN'),
    },
    // The name and link of a license are shown with every image that has it, and every image upload form
    // lists the licenses to choose from - so reading them cannot be reserved for license admins.
    readAll: {
        authorizer: Require.nothing(),
    },
    update: {
        params: licenseId,
        data: license.partial(),
        authorizer: Require.permission('LICENSE_ADMIN'),
    },
    destroy: {
        params: licenseId,
        authorizer: Require.permission('LICENSE_ADMIN'),
    },
})

export const licenseInternalContract = defineSubContract('licensesInternal', {
    generateStandardLicense: { params: standardLicenseName },
    readStandardLicense: { params: standardLicenseName },
})
