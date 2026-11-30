import { interestGroupAuth } from './auth'
import { groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { defineContract } from '@/services/serviceContract'

export const interestGroupContract = defineContract('interestGroups', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: interestGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('INTEREST_GROUP_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('INTEREST_GROUP_USE'),
        },
    }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: interestGroupAuth.migrateGroup,
            pension: interestGroupAuth.pension,
        },
    }),
})
