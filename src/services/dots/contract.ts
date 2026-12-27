import {
    dotDataFieldSchemas,
    dotInternalDataFieldSchemas,
    dotParamsFieldSchemas,
} from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

const dotId = dotParamsFieldSchemas.pick({ id: true })

// Not required by the field itself, since a dot given for an event says why without the giver's own words.
const reasonRequired = 'Begrunnelse må fylles ut'

export const dotContract = defineContract('dots', {
    /** A dot is given in the name of the one giving it, the accuser. */
    create: {
        params: dotParamsFieldSchemas.pick({ accuserId: true }),
        data: dotDataFieldSchemas.pick({ value: true, userId: true }).extend({
            reason: dotDataFieldSchemas.shape.reason.min(1, reasonRequired),
        }),
        authorizer: Require.userId().permission('DOTS_ADMIN'),
    },
    update: {
        params: dotId,
        data: dotDataFieldSchemas.pick({ value: true }).extend({
            reason: dotDataFieldSchemas.shape.storedReason.min(1, reasonRequired),
        }).partial(),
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

const accuser = dotParamsFieldSchemas.pick({ accuserId: true })

export const dotInternalContract = defineSubContract('dotsInternal', {
    createInternal: {
        params: accuser,
        data: dotInternalDataFieldSchemas.pick({ value: true, reason: true, userId: true }).extend({
            event: dotInternalDataFieldSchemas.shape.event.nullable(),
        }),
    },
    createManyInternal: {
        params: accuser,
        data: dotInternalDataFieldSchemas.pick({ value: true, reason: true, userIds: true, event: true }),
    },
    numberOfActiveDotsForUser: {
        params: dotParamsFieldSchemas.pick({ userId: true }),
    },
})
