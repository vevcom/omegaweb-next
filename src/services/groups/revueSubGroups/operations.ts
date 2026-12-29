import '@ow-server-only'
import { revueSubGroupContract, revueSubGroupInternalContract } from './contract'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { groupOperations } from '@/services/groups/operations'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementReorderMembersOperation,
    implementMemberManagement,
} from '@/services/groups/implementGroupType'
import { isGroupOfType } from '@/services/groups/groupChecks'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userOperations } from '@/services/users/operations'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { GroupType } from '@/prisma-generated-pn-types'

const commonGroupOperations = implementGroupType(revueSubGroupContract.groupType, GroupType.REVUE_SUB_GROUP)

const memberManagement = implementMemberManagement(revueSubGroupContract.members, GroupType.REVUE_SUB_GROUP)

const memberOrdering = implementReorderMembersOperation(revueSubGroupContract.reorderMembers, GroupType.REVUE_SUB_GROUP)

const migration = implementManualMigrationPerGroup(revueSubGroupContract.migration, GroupType.REVUE_SUB_GROUP)

/**
 * The operations of the revue's own groups. A sub group is named by its revue group, so the revue
 * service makes and destroys one with its revue group, through `internal`, and nothing else does.
 */
export const revueSubGroupOperations = {
    readExpanded: commonGroupOperations.readExpanded,
    readMembers: commonGroupOperations.readMembers,
    readMembershipsOfUser: commonGroupOperations.readMembershipsOfUser,
    addMembers: memberManagement.addMembers,
    removeMembers: memberManagement.removeMembers,
    setMemberAdmin: memberManagement.setMemberAdmin,
    setMemberTitle: memberManagement.setMemberTitle,
    reorderMembers: memberOrdering.reorderMembers,
    destroyMembership: memberManagement.destroyMembership,
    migrateGroup: migration.migrateGroup,
    pension: migration.pension,

    readAddableUsers: defineOperation(revueSubGroupContract.readAddableUsers, {
        read: true,
        authorizerData: ({ params }) => ({ groupId: params.groupId }),
        operation: async ({ prisma, params }) => {
            if (!await isGroupOfType(prisma, params.groupId, GroupType.REVUE_SUB_GROUP)) {
                throw new ServiceError('NOT FOUND', 'Fant ikke revyundergruppen')
            }
            return userOperations.internal.readPageOf.internalCall({
                prisma,
                params: { paging: params.paging, withChatAccount: false },
            })
        },
    }),

    internal: {
        create: defineSubOperation(revueSubGroupInternalContract.create, {
            read: false,
            operation: async ({ prisma }) => {
                const { order } = await omegaOrderOperations.readCurrent.internalCall({ prisma })
                return await prisma8Of(prisma).orm.public.RevueSubGroup.create({
                    group: group => group.create({ groupType: GroupType.REVUE_SUB_GROUP, order }),
                })
            },
        }),

        destroy: defineSubOperation(revueSubGroupInternalContract.destroy, {
            read: false,
            operation: async ({ prisma, params }) => {
                const revueSubGroup = await orNotFound(
                    prisma8Of(prisma).orm.public.RevueSubGroup.whereUnique({ id: params.id }).deleteFirst()
                )
                await groupOperations.destroy.internalCall({ prisma, params: { groupId: revueSubGroup.groupId } })
            },
        }),
    },
} as const
