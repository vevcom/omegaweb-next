import '@ow-server-only'
import { revueSubGroupContract } from './contract'
import { revueSubGroupParamsFieldSchemas } from './schemas'
import { groupOperations } from '@/services/groups/operations'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementReorderMembersOperation,
    implementMemberManagement,
    ruleDataOfGroup,
    ruleDataOfPensionableGroup,
    ruleDataOfUser,
} from '@/services/groups/implementGroupType'
import { isGroupOfType } from '@/services/groups/groupChecks'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userOperations } from '@/services/users/operations'
import { defineOperation, defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { GroupType } from '@/prisma-generated-pn-types'

const commonGroupOperations = implementGroupType(revueSubGroupContract.groupType, {
    type: GroupType.REVUE_SUB_GROUP,
    ruleData: {
        readExpanded: {},
        readMembers: ruleDataOfGroup,
        readMembershipsOfUser: ruleDataOfUser,
    },
})

const memberManagement = implementMemberManagement(revueSubGroupContract.members, {
    type: GroupType.REVUE_SUB_GROUP,
    ruleData: {
        addMembers: ruleDataOfPensionableGroup,
        removeMembers: ruleDataOfPensionableGroup,
        setMemberAdmin: ruleDataOfPensionableGroup,
        setMemberTitle: ruleDataOfPensionableGroup,
        destroyMembership: ruleDataOfPensionableGroup,
    },
})

const memberOrdering = implementReorderMembersOperation(revueSubGroupContract.reorderMembers, {
    type: GroupType.REVUE_SUB_GROUP,
    ruleData: ruleDataOfPensionableGroup,
})

const migration = implementManualMigrationPerGroup(revueSubGroupContract.migration, {
    type: GroupType.REVUE_SUB_GROUP,
    ruleData: {
        migrateGroup: ruleDataOfPensionableGroup,
        pension: {},
    },
})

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
        authorizerData: ({ params }) => ({ groupId: params.groupId }),
        operation: async ({ prisma, params }) => {
            if (!await isGroupOfType(prisma, params.groupId, GroupType.REVUE_SUB_GROUP)) {
                throw new ServiceError('NOT FOUND', 'Fant ikke revyundergruppen')
            }
            return userOperations.internal.readPageOf.internalCall({
                prisma,
                params: { paging: params.paging },
                operationImplementationFields: { where: {} },
            })
        },
    }),

    internal: {
        create: defineSubOperation({
            operation: () => async ({ prisma }) => {
                const { order } = await omegaOrderOperations.readCurrent({ prisma, bypassAuth: true })
                return prisma.revueSubGroup.create({
                    data: { group: { create: { groupType: GroupType.REVUE_SUB_GROUP, order } } },
                })
            },
        }),

        destroy: defineSubOperation({
            paramsSchema: () => revueSubGroupParamsFieldSchemas.pick({ id: true }),
            operation: () => async ({ prisma, params }) => {
                const revueSubGroup = await prisma.revueSubGroup.delete({ where: { id: params.id } })
                await groupOperations.destroy.internalCall({ prisma, params: { groupId: revueSubGroup.groupId } })
            },
        }),
    },
} as const
