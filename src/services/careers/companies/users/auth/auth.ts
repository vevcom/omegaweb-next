import { adminOrCompanyAdminOrSelf } from '@/services/careers/companies/users/auth'
import { Require } from '@/auth/authorizer/Require'

export const companyUserAuthAuth = {
    sendPasswordLink: adminOrCompanyAdminOrSelf,
    // The one changing it, as `callerCompanyUserId`, is the session's company user, or none.
    registerNewEmail: Require.allOf(adminOrCompanyAdminOrSelf, Require.callerCompanyUserIdOrNone()),
} as const
