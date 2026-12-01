import { revueSubGroupAuth } from './auth'
import { groupMembersOrderContract, groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const revueSubGroupContract = defineContract('revueSubGroups', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: revueSubGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('REVUE_ADMIN'),
            readMembershipsOfUser: requireReadMembershipsOfUser('USERS_USE'),
        },
    }),
    reorderMembers: groupMembersOrderContract.reorderMembers.implement({ authorizer: revueSubGroupAuth.reorderMembers }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: Require.permission('REVUE_ADMIN'),
            pension: Require.permission('REVUE_ADMIN'),
        },
    }),
})
