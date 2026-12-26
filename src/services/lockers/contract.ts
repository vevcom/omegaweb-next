import { lockerDataFieldSchemas, lockerParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { readPageInputSchemaObject } from '@/lib/paging/schema'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

const lockerId = lockerParamsFieldSchemas.pick({
    id: true,
})

export const lockerContract = defineContract('lockers', {
    create: {
        data: lockerDataFieldSchemas.pick({
            building: true,
            floor: true,
            id: true,
        }),
        authorizer: Require.permission('LOCKER_ADMIN'),
    },
    read: {
        params: lockerId,
        authorizer: Require.permission('LOCKER_USE'),
    },
    readPage: {
        params: readPageInputSchemaObject(lockerId, z.undefined()),
        authorizer: Require.permission('LOCKER_USE'),
    },
    update: {
        params: lockerId,
        // The number stays: it is what the QR code on the locker points at.
        data: lockerDataFieldSchemas.pick({
            building: true,
            floor: true,
        }),
        authorizer: Require.permission('LOCKER_ADMIN'),
    },
    destroy: {
        params: lockerId,
        authorizer: Require.permission('LOCKER_ADMIN'),
    },
})
