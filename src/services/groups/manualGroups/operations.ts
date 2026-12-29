import '@ow-server-only'
import { manualGroupContract } from './contract'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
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

        return await prisma8Of(prisma).orm.public.ManualGroup.create({
            ...data,
            group: group => group.create({ groupType: GroupType.MANUAL_GROUP, order }),
        })
    }
})

const readMany = defineOperation(manualGroupContract.readMany, {
    read: true,
    operation: async ({ prisma }) => (await manualGroupsWithPensioned(prisma).all())
        .map(manualGroup => linked('ManualGroup', manualGroup))
})

const read = defineOperation(manualGroupContract.read, {
    read: true,
    operation: async ({ prisma, params: { id } }) => linked(
        'ManualGroup',
        await manualGroupsWithPensioned(prisma).whereUnique({ id }).firstOrThrow()
    )
})

const update = defineOperation(manualGroupContract.update, {
    read: false,
    authorizerData: ({ prisma, params }) => pensionedOfManualGroup(prisma, params.id),
    operation: ({ prisma, params: { id }, data }) => orNotFound(
        prisma8Of(prisma).orm.public.ManualGroup.whereUnique({ id }).updateFirst(data)
    ),
})

const destroy = defineOperation(manualGroupContract.destroy, {
    read: false,
    authorizerData: ({ prisma, params }) => pensionedOfManualGroup(prisma, params.id),
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }) => {
        const manualGroup = await orNotFound(
            prisma8Of(prisma).orm.public.ManualGroup.whereUnique({ id: params.id }).deleteFirst()
        )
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
    const manualGroup = await manualGroupsWithPensioned(prisma).whereUnique({ id }).first()
    return { pensioned: manualGroup ? linked('ManualGroup', manualGroup).group.pensioned : false }
}

function manualGroupsWithPensioned(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.ManualGroup.include('group', group => group.select('pensioned'))
}
