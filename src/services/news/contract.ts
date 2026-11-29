import { newsAuth } from './auth'
import { newsSchemas } from './schemas'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

export const newsContract = defineContract('news', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: newsSchemas.params.visibility,
        authorizers: {
            readDoubleLevelMatrix: newsAuth.readDoubleLevelMatrix,
            updateRegularLevel: newsAuth.updateRegularLevel,
            updateAdminLevel: newsAuth.updateAdminLevel,
        },
    }),
})
