import '@ow-server-only'
import { manualGroupAuth } from './auth'
import { manualGroupContract } from './contract'
import { assertGroupNotPensioned } from '@/services/groups/groupChecks'
import { groupOperations } from '@/services/groups/operations'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementSimpleAddRemoveMembersOperation,
    ruleDataOfGroup,
    ruleDataOfUser,
} from '@/services/groups/implementGroupType'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { defineOperation } from '@/services/serviceOperation'
import { GroupType } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const commonGroupOperations = implementGroupType(manualGroupContract.groupType, {
    type: GroupType.MANUAL_GROUP,
    ruleData: {
        readExpanded: {},
        readMembers: ruleDataOfGroup,
        readMembershipsOfUser: ruleDataOfUser,
    },
})

const memberManagement = implementSimpleAddRemoveMembersOperation({
    type: GroupType.MANUAL_GROUP,
    auth: {
        addMembers: ({ groupId }) => manualGroupAuth.addMembers.data({ groupId }),
        removeMembers: ({ groupId }) => manualGroupAuth.removeMembers.data({ groupId }),
        setMemberAdmin: ({ groupId }) => manualGroupAuth.setMemberAdmin.data({ groupId }),
        setMemberTitle: ({ groupId }) => manualGroupAuth.setMemberTitle.data({ groupId }),
        destroyMembership: ({ groupId }) => manualGroupAuth.destroyMembership.data({ groupId }),
    },
})

const migration = implementManualMigrationPerGroup(manualGroupContract.migration, {
    type: GroupType.MANUAL_GROUP,
    ruleData: {
        migrateGroup: ruleDataOfGroup,
        pension: {},
    },
})

const create = defineOperation(manualGroupContract.create, {
    operation: async ({ prisma, data }) => {
        const { order } = await omegaOrderOperations.readCurrent({ bypassAuth: true })

        return prisma.manualGroup.create({
            data: {
                ...data,
                group: {
                    create: {
                        groupType: GroupType.MANUAL_GROUP,
                        order,
                    }
                }
            },
        })
    }
})

const readMany = defineOperation(manualGroupContract.readMany, {
    operation: async ({ prisma }) => prisma.manualGroup.findMany({
        include: { group: { select: { pensioned: true } } },
    })
})

const read = defineOperation(manualGroupContract.read, {
    operation: async ({ prisma, params }) => prisma.manualGroup.findUniqueOrThrow({
        where: { id: params.id },
        include: { group: { select: { pensioned: true } } },
    })
})

/** The group behind a manual group, for the pensioned check. */

const update = defineOperation(manualGroupContract.update, {
    operation: async ({ prisma, params, data }) => {
        await assertGroupNotPensioned(prisma, await readGroupIdOfManualGroup(prisma, params.id))

        return prisma.manualGroup.update({
            where: { id: params.id },
            data,
        })
    }
})

const destroy = defineOperation(manualGroupContract.destroy, {
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        await assertGroupNotPensioned(prisma, await readGroupIdOfManualGroup(prisma, params.id))

        const manualGroup = await prisma.manualGroup.delete({
            where: { id: params.id },
        })
        await groupOperations.destroy.internalCall({
            prisma,
            params: { groupId: manualGroup.groupId },
        })
        return manualGroup
    }
})

export const manualGroupOperations = {
    create,
    read,
    readMany,
    update,
    destroy,
    readExpanded: commonGroupOperations.readExpanded,
    readMembers: commonGroupOperations.readMembers,
    readMembershipsOfUser: commonGroupOperations.readMembershipsOfUser,
    addMembers: memberManagement.addMembers,
    removeMembers: memberManagement.removeMembers,
    setMemberAdmin: memberManagement.setMemberAdmin,
    setMemberTitle: memberManagement.setMemberTitle,
    destroyMembership: memberManagement.destroyMembership,
    migrateGroup: migration.migrateGroup,
    pension: migration.pension,
} as const

async function readGroupIdOfManualGroup(prisma: PrismaPossibleTransaction<false>, id: number) {
    return (await prisma.manualGroup.findUniqueOrThrow({ where: { id }, select: { groupId: true } })).groupId
}
