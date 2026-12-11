import {
    visibilityAdminLevelDataFieldSchemas,
    visibilityDataFieldSchemas,
    visibilityParamsFieldSchemas,
} from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const visibilityId = visibilityParamsFieldSchemas.pick({ visibilityId: true })
const requirements = visibilityDataFieldSchemas.pick({ requirements: true })
const adminRequirements = visibilityAdminLevelDataFieldSchemas.pick({ requirements: true })

/**
 * The two visibilities an owner holds as its regular and admin levels. An owner implements it whole
 * in its own contract, with its rule for each entry and the implementation params that name its row.
 */
export const doubleLevelVisibilityContract = defineSubContract('doubleLevelVisibility', {
    readDoubleLevelMatrix: {},
    updateRegularLevel: {
        params: visibilityId,
        data: requirements,
    },
    updateAdminLevel: {
        params: visibilityId,
        data: adminRequirements,
    },
})

/**
 * One visibility an owner holds, such as who owns a mailing list. An owner implements it whole in its
 * own contract, with its rule for each entry and the implementation params that name its row.
 */
export const visibilityContract = defineSubContract('visibility', {
    readMatrix: {},
    update: {
        params: visibilityId,
        data: requirements,
    },
})
