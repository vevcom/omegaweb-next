import { feideAccountDataFieldSchemas, feideAccountParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const feideAccountId = feideAccountParamsFieldSchemas.pick({ feideAccountId: true })

/** NextAuth's helper: only its adapter and callbacks call these, with `internalCall`. */
export const feideAccountInternalContract = defineSubContract('feideAccountsInternal', {
    create: { data: feideAccountDataFieldSchemas },
    readUser: { params: feideAccountId },
    updateEmail: { params: feideAccountId, data: feideAccountDataFieldSchemas.pick({ email: true }) },
})
