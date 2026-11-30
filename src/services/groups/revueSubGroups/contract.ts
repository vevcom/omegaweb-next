import { revueSubGroupAuth } from './auth'
import { groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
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
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: Require.permission('REVUE_ADMIN'),
            pension: Require.permission('REVUE_ADMIN'),
        },
    }),
})
