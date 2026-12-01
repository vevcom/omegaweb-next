import {
    createCompanyUserAction,
    destroyCompanyUserAction,
    updateCompanyUserAction,
    updateCompanyUserRoleAction,
} from './actions'
import { companyUserContract } from '@/services/careers/companies/users/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const companyUserCapabilities = defineCapabilities(companyUserContract, {
    create: createCompanyUserAction,
    update: updateCompanyUserAction,
    updateRole: updateCompanyUserRoleAction,
    destroy: destroyCompanyUserAction,
})
