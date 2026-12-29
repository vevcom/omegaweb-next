import {
    visibilityAdminLevelDataFieldSchemas,
    visibilityDataFieldSchemas,
    visibilityParamsFieldSchemas,
} from './schemas'
import { defineSubContract } from '@/services/serviceContract'
import type { z } from 'zod'

const visibilityId = visibilityParamsFieldSchemas.pick({ visibilityId: true })
const requirements = visibilityDataFieldSchemas.pick({ requirements: true })
const levelRequirements = visibilityDataFieldSchemas.pick({
    visibilityRegularRequirements: true,
    visibilityAdminRequirements: true,
})
const levelIds = visibilityParamsFieldSchemas.pick({ visibilityRegularId: true, visibilityAdminId: true })
const adminRequirements = visibilityAdminLevelDataFieldSchemas.pick({ requirements: true })

/**
 * The two visibilities an owner holds as its regular and admin levels. An owner implements it whole
 * in its own contract, with its authorizer for each entry and the implementation params that name its row.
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
 * own contract, with its authorizer for each entry and the implementation params that name its row.
 */
export const visibilityContract = defineSubContract('visibility', {
    readMatrix: {},
    update: {
        params: visibilityId,
        data: requirements,
    },
})

export const visibilityInternalContract = defineSubContract('visibilityInternal', {
    create: {},
    createWithRequirements: { data: requirements },
    destroy: { params: visibilityId },
    createLevels: { data: levelRequirements },
    destroyLevels: { params: levelIds },
})

/**
 * The reads of one owner's matrix, whose params are the owner's implementation params, so each
 * factory makes it from those of the owner it is given.
 */
export function visibilityOwnerInternalContract<ImplementationParamsSchema extends z.ZodTypeAny>(
    implementationParams: ImplementationParamsSchema,
) {
    return defineSubContract('visibilityOwnerInternal', {
        readMatrix: { params: implementationParams },
        readDoubleLevelMatrix: { params: implementationParams },
    })
}
