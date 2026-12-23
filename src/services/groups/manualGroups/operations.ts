import '@ow-server-only'
import { manualGroupContract } from './contract'
import { groupOperations } from '@/services/groups/operations'
import {
    implementGroupType,
    implementManualMigrationPerGroup,
    implementMemberManagement,
} from '@/services/groups/implementGroupType'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { defineOperation } from '@/services/serviceOperation'
import { GroupType } from '@/prisma-generated-pn-types'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const commonGroupOperations = implementGroupType(manualGroupContract.groupType, GroupType.MANUAL_GROUP)

const memberManagement = implementMemberManagement(manualGroupContract.members, GroupType.MANUAL_GROUP)

const migration = implementManualMigrationPerGroup(manualGroupContract.migration, GroupType.MANUAL_GROUP)

const create = defineOperation(manualGroupContract.create, {
    read: false,
    operation: async ({ prisma, data }) => {
        const { order } = await omegaOrderOperations.readCurrent.internalCall({})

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
    read: true,
    operation: async ({ prisma }) => prisma.manualGroup.findMany({
        include: { group: { select: { pensioned: true } } },
    })
})

const read = defineOperation(manualGroupContract.read, {
    read: true,
    operation: async ({ prisma, params }) => prisma.manualGroup.findUniqueOrThrow({
        where: { id: params.id },
        include: { group: { select: { pensioned: true } } },
    })
})

const update = defineOperation(manualGroupContract.update, {
    read: false,
    authorizerData: ({ prisma, params }) => pensionedOfManualGroup(prisma, params.id),
    operation: ({ prisma, params, data }) => prisma.manualGroup.update({
        where: { id: params.id },
        data,
    }),
})

const destroy = defineOperation(manualGroupContract.destroy, {
    read: false,
    authorizerData: ({ prisma, params }) => pensionedOfManualGroup(prisma, params.id),
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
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

/** One that does not exist is not pensioned, so its operation says it is not found. */
async function pensionedOfManualGroup(prisma: PrismaPossibleTransaction<false>, id: number) {
    const manualGroup = await prisma.manualGroup.findUnique({
        where: { id },
        select: { group: { select: { pensioned: true } } },
    })
    return { pensioned: manualGroup?.group.pensioned ?? false }
}
