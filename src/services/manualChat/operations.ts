import '@ow-server-only'
import { readManualChatSpaceAdminUserIds } from './roles'
import { manualChatSpaceContract } from './contract'
import { texts } from '@/services/chat/texts'
import { implementChatSpaceName, implementChatSpaces } from '@/services/chat/spaces/implement'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const adminsOf = async ({ prisma, params }: { prisma: PrismaPossibleTransaction<false>, params: { spaceId: number } }) => ({
    adminUserIds: await readManualChatSpaceAdminUserIds({ prisma, spaceId: params.spaceId }),
})

const implemented = implementChatSpaces(manualChatSpaceContract.chatSpace, {
    purpose: 'MANUAL',
    // Every space of this purpose is this service's.
    ownershipCheck: () => true,
    authorizerData: adminsOf,
})

const named = implementChatSpaceName(manualChatSpaceContract.chatSpaceName, {
    ownsSpace: implemented.ownsSpace,
    authorizerDataConfig: {},
})

async function assertIsLiveManualSpace(prisma: PrismaPossibleTransaction<false>, spaceId: number) {
    const space = await prisma.chatSpace.findFirst({ where: { id: spaceId, purpose: 'MANUAL', destroyedAt: null } })
    if (!space) throw new ServiceError('NOT FOUND', texts.spaceNotFound)
    return space
}

const userOverview = { id: true, username: true, firstname: true, lastname: true } as const

const create = defineOperation(manualChatSpaceContract.create, {
    read: false,
    operation: ({ prisma, data }) => implemented.internal.create.internalCall({ prisma, data }),
})

const readAll = defineOperation(manualChatSpaceContract.readAll, {
    read: true,
    operation: async ({ prisma }) => {
        const spaces = await prisma.chatSpace.findMany({
            where: { purpose: 'MANUAL', destroyedAt: null },
            select: {
                id: true,
                name: true,
                manualAdmins: { select: { user: { select: userOverview } }, orderBy: { createdAt: 'asc' } },
                _count: { select: { members: true } },
            },
            orderBy: { name: 'asc' },
        })
        return spaces.map(({ manualAdmins, _count, ...space }) => ({
            ...space,
            admins: manualAdmins.map(admin => admin.user),
            memberCount: _count.members,
        }))
    },
})

const read = defineOperation(manualChatSpaceContract.read, {
    read: true,
    authorizerData: adminsOf,
    operation: async ({ prisma, params }) => {
        const space = await assertIsLiveManualSpace(prisma, params.spaceId)
        const [rooms, members, admins] = await Promise.all([
            implemented.internal.readRooms.internalCall({ prisma, params }),
            implemented.internal.readMembers.internalCall({ prisma, params }),
            prisma.manualChatSpaceAdmin.findMany({
                where: { spaceId: params.spaceId },
                select: { user: { select: userOverview } },
                orderBy: { createdAt: 'asc' },
            }),
        ])
        return {
            space: { id: space.id, name: space.name, onHomeserver: space.matrixRoomId !== null },
            rooms,
            members,
            admins: admins.map(admin => admin.user),
        }
    },
})

/** The spaces a user is an admin of. */
const readAdministered = defineOperation(manualChatSpaceContract.readAdministered, {
    read: true,
    authorizerData: ({ params }) => ({ userId: params.userId }),
    operation: ({ prisma, params }) => prisma.chatSpace.findMany({
        where: { purpose: 'MANUAL', destroyedAt: null, manualAdmins: { some: { userId: params.userId } } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
    }),
})

const addAdmins = defineOperation(manualChatSpaceContract.addAdmins, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        await assertIsLiveManualSpace(prisma, params.spaceId)
        await prisma.manualChatSpaceAdmin.createMany({
            data: data.userIds.map(userId => ({ spaceId: params.spaceId, userId })),
            skipDuplicates: true,
        })
    },
})

/** One who is an admin no longer stays a member of the space, until they are removed. */
const removeAdmins = defineOperation(manualChatSpaceContract.removeAdmins, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        await prisma.manualChatSpaceAdmin.deleteMany({
            where: { spaceId: params.spaceId, userId: { in: data.userIds } },
        })
    },
})

export const manualChatSpaceOperations = {
    create,
    readAll,
    read,
    readAdministered,
    addAdmins,
    removeAdmins,
    update: named.update,
    destroy: implemented.destroy,
    readAddableUsers: implemented.readAddableUsers,
    addMembers: implemented.addMembers,
    removeMembers: implemented.removeMembers,
    createRoom: implemented.createRoom,
    updateRoom: implemented.updateRoom,
    destroyRoom: implemented.destroyRoom,
    addRoomMembers: implemented.addRoomMembers,
    removeRoomMembers: implemented.removeRoomMembers,
} as const
