import { adminOrGroupAdminUnlessPensioned, adminUnlessPensioned, manualGroupAuth } from './auth'
import { manualGroupDataFieldSchemas, manualGroupParamsFieldSchemas } from './schemas'
import {
    groupMemberManagementContract,
    groupMigrationContract,
    groupTypeContract,
} from '@/services/groups/subservice/contract'
import { requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { Require } from '@/auth/authorizer/Require'
import { defineContract } from '@/services/serviceContract'

const manualGroup = manualGroupDataFieldSchemas.pick({
    name: true,
    shortName: true,
})

const manualGroupId = manualGroupParamsFieldSchemas.pick({
    id: true,
})

export const manualGroupContract = defineContract('manualGroups', {
    create: {
        data: manualGroup,
        authorizer: Require.permission('MANUAL_GROUP_ADMIN'),
    },
    read: {
        params: manualGroupId,
        authorizer: Require.permission('MANUAL_GROUP_USE'),
    },
    readMany: {
        authorizer: Require.permission('MANUAL_GROUP_USE'),
    },
    update: {
        params: manualGroupId,
        data: manualGroup.partial(),
        authorizer: adminUnlessPensioned,
    },
    destroy: {
        params: manualGroupId,
        authorizer: adminUnlessPensioned,
    },
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: manualGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('MANUAL_GROUP_USE'),
            readMembershipsOfUser: requireReadMembershipsOfUser('MANUAL_GROUP_USE'),
        },
    }),
    members: groupMemberManagementContract.implement({
        authorizers: {
            addMembers: adminOrGroupAdminUnlessPensioned,
            removeMembers: adminOrGroupAdminUnlessPensioned,
            setMemberAdmin: adminOrGroupAdminUnlessPensioned,
            setMemberTitle: adminOrGroupAdminUnlessPensioned,
            destroyMembership: adminOrGroupAdminUnlessPensioned,
        },
    }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: adminOrGroupAdminUnlessPensioned,
            pension: Require.permission('MANUAL_GROUP_ADMIN'),
        },
    }),
})
