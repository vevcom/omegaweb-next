import { loginSessionOwnerSchema, loginSessionParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

export const loginSessionContract = defineContract('loginSessions', {
    /** A login session is ended by itself alone, which is a logout. */
    end: {
        params: loginSessionParamsFieldSchemas.pick({ sid: true }),
        authorizer: Require.loginSession(),
    },
})

export const loginSessionInternalContract = defineSubContract('loginSessionsInternal', {
    start: { data: loginSessionOwnerSchema },
    readOwner: { params: loginSessionParamsFieldSchemas.pick({ sid: true }) },
    check: { params: loginSessionParamsFieldSchemas.pick({ sid: true, provider: true }) },
})
