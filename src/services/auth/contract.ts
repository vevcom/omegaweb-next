import { authDataFieldSchemas, authParamsFieldSchemas } from './schemas'
import { accountFlowsContract } from '@/services/accountFlows/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const token = authParamsFieldSchemas.pick({ token: true })
const userId = authParamsFieldSchemas.pick({ userId: true })

export const authContract = defineContract('auth', {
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
    sendLinkFeideAccountEmail: {
        params: authParamsFieldSchemas.pick({ userId: true, site: true }),
        data: authDataFieldSchemas.pick({ usernameOrEmail: true }),
        authorizer: Require.userId(),
    },
    readFeideLoginMatch: {
        params: userId,
        authorizer: Require.userId(),
    },
    // A valid token is the entire admission control of the two link operations, not the session. It is
    // verified in the operation itself.
    verifyLinkFeideAccountToken: {
        params: token,
        authorizer: Require.nothing(),
    },
    linkFeideAccount: {
        params: token,
        authorizer: Require.nothing(),
    },
    adminLinkFeideAccount: {
        data: authDataFieldSchemas.pick({ fromUsername: true, toUsername: true }),
        authorizer: Require.permission('USERS_ADMIN'),
    },
})
