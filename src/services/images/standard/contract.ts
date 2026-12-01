import { standardImageCollectionAuth } from './auth'
import { standardImageParamsFieldSchemas } from './schemas'
import { specialCollectionContract } from '@/services/images/subservice/special/contract'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const standardImageCollectionContract = defineContract('standardImageCollection', {
    readStandardImage: {
        params: standardImageParamsFieldSchemas.pick({
            standardImage: true,
        }),
        authorizer: Require.nothing(),
    },
    readAllStandardImages: {
        authorizer: Require.nothing(),
    },
    imageCollection: specialCollectionContract.implement({ authorizers: standardImageCollectionAuth.imageCollection }),
})
