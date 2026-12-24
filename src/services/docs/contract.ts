import { docsParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const docsContract = defineContract('docs', {
    checkExist: {
        authorizer: Require.nothing(),
    },
    readTree: {
        params: docsParamsFieldSchemas.pick({ tab: true }),
        authorizer: Require.nothing(),
    },
    read: {
        params: docsParamsFieldSchemas.pick({ path: true }),
        authorizer: Require.nothing(),
    },
})
