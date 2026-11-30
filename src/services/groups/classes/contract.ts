import { classAuth } from './auth'
import { groupStraightAwayMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const classContract = defineContract('classes', {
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
