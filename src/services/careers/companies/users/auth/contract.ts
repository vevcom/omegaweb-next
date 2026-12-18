import { companyUserAuthDataFieldSchemas, companyUserAuthParamsFieldSchemas } from './schemas'
import { adminOrCompanyAdminOrSelf } from '@/services/careers/companies/users/auth'
import { accountFlowsContract } from '@/services/accountFlows/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const companyUserAuthContract = defineContract('companyUserAuth', {
    sendPasswordLink: {
        params: companyUserAuthParamsFieldSchemas.pick({ id: true }),
        authorizer: adminOrCompanyAdminOrSelf,
    },
    registerNewEmail: {
        params: companyUserAuthParamsFieldSchemas.pick({ id: true, changedByCompanyUserId: true }),
        data: companyUserAuthDataFieldSchemas.pick({ email: true, currentPassword: true }),
        // The one changing it, as `callerCompanyUserId`, is the session's company user, or none.
        authorizer: Require.allOf(adminOrCompanyAdminOrSelf, Require.callerCompanyUserIdOrNone()),
    },
    // A valid token is the entire admission control of each flow, not the session. It is verified in
    // the operation itself.
    accountFlows: accountFlowsContract.implement({
        authorizers: {
            verifyResetPasswordToken: Require.nothing(),
            resetPassword: Require.nothing(),
            sendResetPasswordEmail: Require.nothing(),
            verifyEmail: Require.nothing(),
        },
    }),
})
