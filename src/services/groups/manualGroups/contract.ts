import { adminOrGroupAdmin, manualGroupAuth } from './auth'
import { groupMigrationContract, groupTypeContract } from '@/services/groups/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

export const manualGroupContract = defineContract('manualGroups', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: manualGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('MANUAL_GROUP_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('MANUAL_GROUP_USE'),
        },
    }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: adminOrGroupAdmin,
            pension: Require.permission('MANUAL_GROUP_ADMIN'),
        },
    }),
})
