import { adminLevel, regularLevel } from './auth'
import { dynamicImageSchemas } from './schemas'
import { doubleLevelVisibilityContract } from '@/services/visibility/contract'
import { defineContract } from '@/services/serviceContract'

export const dynamicImageContract = defineContract('dynamicImages', {
    visibility: doubleLevelVisibilityContract.implement({
        implementationParams: dynamicImageSchemas.params.visibility,
        authorizers: {
            readDoubleLevelMatrix: regularLevel,
            updateRegularLevel: adminLevel,
            updateAdminLevel: adminLevel,
        },
    }),
})
