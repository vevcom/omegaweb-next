import {
    omegaMembershipGroupDataFieldSchemas,
    omegaMembershipGroupParamsFieldSchemas,
    omegaMembershipUserLevelParamsSchema,
} from './schemas'
import { groupStraightAwayMigrationContract, groupTypeContract } from '@/services/groups/subservice/contract'
import { requireReadGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'
import { z } from 'zod'

const user = omegaMembershipGroupParamsFieldSchemas.pick({
    userId: true,
})

export const omegaMembershipGroupContract = defineContract('omegaMembershipGroups', {
    read: {
        params: z.union([
            omegaMembershipGroupParamsFieldSchemas.pick({ id: true }),
            omegaMembershipGroupParamsFieldSchemas.pick({ omegaMembershipLevel: true }),
        ]),
        authorizer: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    },
    readMany: {
        authorizer: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    },
    readUserLevel: {
        params: user,
        authorizer: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE').or().userId(),
    },
    inferUserLevel: {
        params: user,
        authorizer: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
    },
    updateUserLevel: {
        params: omegaMembershipUserLevelParamsSchema,
        authorizer: Require.permission('OMEGA_MEMBERSHIP_GROUP_ADMIN'),
    },
    updateUserOrder: {
        params: user,
        data: omegaMembershipGroupDataFieldSchemas.pick({ order: true }),
        authorizer: Require.permission('OMEGA_MEMBERSHIP_GROUP_ADMIN'),
    },
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: Require.permission('OMEGA_MEMBERSHIP_GROUP_USE'),
            readMembers: requireReadGroupMembers('OMEGA_MEMBERSHIP_GROUP_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('OMEGA_MEMBERSHIP_GROUP_USE'),
        },
    }),
    migration: groupStraightAwayMigrationContract.implement({
        authorizers: {
            migrateGroups: Require.permission('OMEGA_MEMBERSHIP_GROUP_ADMIN'),
        },
    }),
})

export const omegaMembershipGroupInternalContract = defineSubContract('omegaMembershipGroupsInternal', {
    lockUserLevel: { params: user },
    writeUserLevel: { params: omegaMembershipUserLevelParamsSchema },
    repairUserLevel: { params: user },
})
