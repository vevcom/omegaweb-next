import {
    dotDataFieldSchemas,
    dotInternalDataFieldSchemas,
    dotInternalParamsFieldSchemas,
    dotParamsFieldSchemas,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const dotId = dotParamsFieldSchemas.pick({ id: true })

export const dotContract = defineContract('dots', {
    /** A dot is given in the name of the one giving it, the accuser. */
    create: {
        params: dotParamsFieldSchemas.pick({ accuserId: true }),
        data: dotDataFieldSchemas.pick({ value: true, reason: true, userId: true }),
        authorizer: Require.userId().permission('DOTS_ADMIN'),
    },
    update: {
        params: dotId,
        data: dotDataFieldSchemas.pick({ value: true, reason: true }).partial(),
        authorizer: Require.permission('DOTS_ADMIN'),
    },
    destroy: {
        params: dotId,
        authorizer: Require.permission('DOTS_ADMIN'),
    },
    readForUser: {
        params: dotParamsFieldSchemas.pick({ userId: true, onlyActive: true }),
        authorizer: Require.permission('DOTS_ADMIN').or().userId(),
    },
})

const accuser = dotInternalParamsFieldSchemas.pick({ accuserId: true })

export const dotInternalContract = defineSubContract('dotsInternal', {
    createInternal: {
        params: accuser,
        data: dotInternalDataFieldSchemas.pick({ value: true, reason: true, userId: true, reasonContext: true }),
    },
    createManyInternal: {
        params: accuser,
        data: dotInternalDataFieldSchemas.pick({ value: true, reason: true, userIds: true, reasonContext: true }),
    },
    numberOfActiveDotsForUser: {
        params: dotInternalParamsFieldSchemas.pick({ userId: true }),
    },
})
