import { classAuth } from './auth'
import { classDataFieldSchemas, classParamsFieldSchemas } from './schemas'
import { groupStraightAwayMigrationContract, groupTypeContract } from '@/services/groups/subservice/contract'
import { requireReadGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'
import { z } from 'zod'

export const classContract = defineContract('classes', {
    read: {
        params: z.union([
            classParamsFieldSchemas.pick({ id: true }),
            classParamsFieldSchemas.pick({ level: true }),
        ]),
        authorizer: Require.permission('CLASS_USE'),
    },
    readMany: {
        authorizer: Require.permission('CLASS_USE'),
    },
    readClassOfUser: {
        params: classParamsFieldSchemas.pick({ userId: true }),
        authorizer: Require.permission('CLASS_USE'),
    },
    changeClassOfUser: {
        /**
         * Who is being moved, and in which order. The order defaults to the one the class groups are
         * currently in, which is where a class membership is normally created.
         */
        params: classParamsFieldSchemas.pick({ userId: true, order: true }),
        /** The class to move them into - what the form actually submits. */
        data: classDataFieldSchemas.pick({ level: true }),
        authorizer: Require.permission('CLASS_ADMIN'),
    },
    bumpClasses: {
        authorizer: Require.permission('CLASS_ADMIN'),
    },
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: classAuth.readExpanded,
            readMembers: requireReadGroupMembers('CLASS_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('CLASS_USE'),
        },
    }),
    migration: groupStraightAwayMigrationContract.implement({
        authorizers: {
            migrateGroups: Require.permission('CLASS_ADMIN'),
        },
    }),
})
