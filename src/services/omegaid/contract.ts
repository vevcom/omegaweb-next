import { omegaIdParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const omegaIdContract = defineContract('omegaId', {
    generate: {
        params: omegaIdParamsFieldSchemas.pick({
            userId: true,
        }),
        authorizer: Require.userId(),
    },
    readPublicKey: {
        authorizer: Require.nothing(),
    },
})
