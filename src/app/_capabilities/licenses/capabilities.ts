import { createLicenseAction, destroyLicenseAction, readAllLicensesAction, updateLicenseAction } from './actions'
import { licenseContract } from '@/services/licenses/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const licenseCapabilities = defineCapabilities(licenseContract, {
    create: createLicenseAction,
    readAll: readAllLicensesAction,
    update: updateLicenseAction,
    destroy: destroyLicenseAction,
})
