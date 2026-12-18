import { revueAdminOrGroupAdmin, revueAdminOrGroupAdminUnlessPensioned, revueSubGroupAuth } from './auth'
import { revueSubGroupParamsFieldSchemas } from './schemas'
import {
    groupMemberManagementContract,
    groupMembersOrderContract,
    groupMigrationContract,
    groupTypeContract,
} from '@/services/groups/subservice/contract'
import { groupNotPensioned, requireReadManagedGroupMembers, requireReadMembershipsOfUser } from '@/services/groups/auth'
import { userReadPageParamsSchema } from '@/services/users/schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

export const revueSubGroupContract = defineContract('revueSubGroups', {
    groupType: groupTypeContract.implement({
        authorizers: {
            readExpanded: revueSubGroupAuth.readExpanded,
            readMembers: requireReadManagedGroupMembers('REVUE_ADMIN'),
            readMembershipsOfUser: requireReadMembershipsOfUser('USERS_USE'),
        },
    }),
    members: groupMemberManagementContract.implement({
        authorizers: {
            addMembers: revueAdminOrGroupAdminUnlessPensioned,
            removeMembers: revueAdminOrGroupAdminUnlessPensioned,
            setMemberAdmin: revueAdminOrGroupAdminUnlessPensioned,
            setMemberTitle: revueAdminOrGroupAdminUnlessPensioned,
            destroyMembership: revueAdminOrGroupAdminUnlessPensioned,
        },
    }),
    /**
     * A page of those who can be added to a sub group: everyone who is not archived, since the revue
     * has members who have graduated or are not in Omega, whom the user list itself shows a user admin
     * alone.
     */
    readAddableUsers: {
        params: userReadPageParamsSchema.merge(revueSubGroupParamsFieldSchemas.pick({ groupId: true })),
        authorizer: revueAdminOrGroupAdmin,
    },
    reorderMembers: groupMembersOrderContract.reorderMembers.implement({
        authorizer: revueAdminOrGroupAdminUnlessPensioned,
    }),
    migration: groupMigrationContract.implement({
        authorizers: {
            migrateGroup: Require.allOf(Require.permission('REVUE_ADMIN'), groupNotPensioned),
            pension: Require.permission('REVUE_ADMIN'),
        },
    }),
})

export const revueSubGroupInternalContract = defineSubContract('revueSubGroupsInternal', {
    create: {},
    destroy: { params: revueSubGroupParamsFieldSchemas.pick({ id: true }) },
})
