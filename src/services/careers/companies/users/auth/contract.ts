import { accountFlowsContract } from '@/services/accountFlows/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const companyUserAuthContract = defineContract('companyUserAuth', {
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
