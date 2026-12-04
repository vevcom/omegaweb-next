import { visibilitySchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * The two visibilities an owner holds as its regular and admin levels. An owner implements it whole
 * in its own contract, with its rule for each entry and the implementation params that name its row.
 */
export const doubleLevelVisibilityContract = defineSubContract('doubleLevelVisibility', {
    readDoubleLevelMatrix: {},
    updateRegularLevel: {
        params: visibilitySchemas.params.update,
        data: visibilitySchemas.data.update,
    },
    updateAdminLevel: {
        params: visibilitySchemas.params.update,
        data: visibilitySchemas.data.updateAdminLevel,
    },
})

/**
 * One visibility an owner holds, such as who owns a mailing list. An owner implements it whole in its
 * own contract, with its rule for each entry and the implementation params that name its row.
 */
export const visibilityContract = defineSubContract('visibility', {
    readMatrix: {},
    update: {
        params: visibilitySchemas.params.update,
        data: visibilitySchemas.data.update,
    },
})
