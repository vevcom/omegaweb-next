import { adminOrCompanyAdminOrSelf } from './auth'
import { companyUserDataFieldSchemas, companyUserParamsFieldSchemas } from './schemas'
import { adminOrCompanyAdmin } from '@/services/careers/companies/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const adminOrCompanyMember = Require.permission('COMPANY_ADMIN').or().companyMember()

const id = companyUserParamsFieldSchemas.pick({ id: true })
const companyId = companyUserParamsFieldSchemas.pick({ companyId: true })

export const companyUserContract = defineContract('companyUsers', {
    readOfCompany: {
        params: companyId,
        authorizer: adminOrCompanyMember,
    },
    read: {
        params: id,
        authorizer: adminOrCompanyMember,
    },
    // Reads the users of every company, so a company's own admin may not.
    searchAcrossCompanies: {
        params: companyUserParamsFieldSchemas.pick({ query: true }),
        authorizer: Require.permission('COMPANY_ADMIN'),
    },
    create: {
        params: companyId,
        data: companyUserDataFieldSchemas.pick({ email: true, firstname: true, lastname: true, admin: true }),
        authorizer: adminOrCompanyAdmin,
    },
    update: {
        params: id,
        data: companyUserDataFieldSchemas.pick({ firstname: true, lastname: true }),
        authorizer: adminOrCompanyAdminOrSelf,
    },
    updateRole: {
        params: id,
        data: companyUserDataFieldSchemas.pick({ admin: true, active: true }),
        // Not the user themself: nobody makes themself an admin, or active again.
        authorizer: adminOrCompanyAdmin,
    },
    destroy: {
        params: id,
        authorizer: adminOrCompanyAdmin,
    },
})
