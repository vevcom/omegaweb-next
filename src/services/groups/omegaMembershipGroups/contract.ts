import { omegaMembershipGroupAuth } from './auth'
import { groupStraightAwayMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const omegaMembershipGroupContract = defineContract('omegaMembershipGroups', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: omegaMembershipGroupAuth.readExpanded,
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
