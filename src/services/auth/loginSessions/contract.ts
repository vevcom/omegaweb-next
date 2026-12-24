import { loginSessionOwnerSchema, loginSessionParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

export const loginSessionInternalContract = defineSubContract('loginSessionsInternal', {
    start: { data: loginSessionOwnerSchema },
    check: { params: loginSessionParamsFieldSchemas.pick({ sid: true, provider: true }) },
})
