import { versionsDataFieldSchemas, versionsParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

export const versionsContract = defineContract('versions', {
    readCurrent: {
        authorizer: Require.nothing(),
    },
    readAll: {
        authorizer: Require.nothing(),
    },
    readRepositoryUrl: {
        authorizer: Require.nothing(),
    },
})

export const versionsInternalContract = defineSubContract('versionsInternal', {
    bake: {
        params: versionsParamsFieldSchemas.pick({ directory: true }),
        data: versionsDataFieldSchemas.pick({ repositoryUrl: true, currentTag: true, releases: true }),
    },
})
