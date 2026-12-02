import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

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
