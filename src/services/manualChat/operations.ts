import '@ow-server-only'
import { readManualChatSpaceAdminUserIds } from './roles'
import { manualChatSpaceContract } from './contract'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma as root } from '@/prisma-pn-client-instance'
import { implementChatSpaceName, implementChatSpaces } from '@/services/chat/spaces/implement'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { userBasicFields } from '@/services/users/constants'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'
import type { RowOf } from '@/prisma/types'

/** Includes what {@link adminUsersOf} takes, the admin of longest standing first. */
const withUser = prisma8Of(root).orm.public.ManualChatSpaceAdmin.fragment(admins => admins
    .orderBy(({ createdAt }) => createdAt.asc())
    .select('id')
    .include('user', user => user.select(...userBasicFields)))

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

const create = defineOperation(manualChatSpaceContract.create, {
    read: false,
    operation: ({ prisma, data }) => implemented.internal.create.internalCall({ prisma, data }),
})

const readAll = defineOperation(manualChatSpaceContract.readAll, {
    read: true,
    operation: async ({ prisma }) => {
        const spaces = await liveManualSpaces(prisma)
            .select('id', 'name')
            .include('manualAdmins', admins => admins.with(withUser))
            .include('members', members => members.count())
            .orderBy(({ name }) => name.asc())
            .all()
        return spaces.map(({ manualAdmins, members, ...space }) => ({
            ...space,
            admins: adminUsersOf(manualAdmins),
            memberCount: members,
        }))
    },
})

const read = defineOperation(manualChatSpaceContract.read, {
    read: true,
    authorizerData: adminsOf,
    operation: async ({ prisma, params }) => {
        const space = await liveManualSpaces(prisma)
            .where({ id: params.spaceId })
            .select('id', 'name', 'matrixRoomId')
            .include('manualAdmins', admins => admins.with(withUser))
            .first()
        if (!space) throw spaceNotFound()
        const [rooms, members] = await Promise.all([
            implemented.internal.readRooms.internalCall({ prisma, params }),
            implemented.internal.readMembers.internalCall({ prisma, params }),
        ])
        return {
            space: { id: space.id, name: space.name, onHomeserver: space.matrixRoomId !== null },
            rooms,
            members,
            admins: adminUsersOf(space.manualAdmins),
        }
    },
})

/** The spaces a user is an admin of. */
const readAdministered = defineOperation(manualChatSpaceContract.readAdministered, {
    read: true,
    authorizerData: ({ params }) => ({ userId: params.userId }),
    operation: async ({ prisma, params }) => await liveManualSpaces(prisma)
        .where(({ manualAdmins }) => manualAdmins.some({ userId: params.userId }))
        .select('id', 'name')
        .orderBy(({ name }) => name.asc())
        .all(),
})

const addAdmins = defineOperation(manualChatSpaceContract.addAdmins, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        const space = await liveManualSpaces(prisma).where({ id: params.spaceId }).select('id').first()
        if (!space) throw spaceNotFound()
        await prisma8Of(prisma).orm.public.ManualChatSpaceAdmin.createAndCount(
            data.userIds.map(userId => ({ spaceId: params.spaceId, userId })),
            { onConflict: 'skip' },
        )
    },
})

/** One who is an admin no longer stays a member of the space, until they are removed. */
const removeAdmins = defineOperation(manualChatSpaceContract.removeAdmins, {
    read: false,
    operation: async ({ prisma, params, data }) => {
        await prisma8Of(prisma).orm.public.ManualChatSpaceAdmin
            .where({ spaceId: params.spaceId })
            .where(({ userId }) => userId.in(data.userIds))
            .deleteAndCount()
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

function liveManualSpaces(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.ChatSpace.where({ purpose: 'MANUAL', destroyedAt: null })
}

function adminUsersOf(admins: RowOf<typeof withUser>[]) {
    return admins.map(admin => linked('ManualChatSpaceAdmin', admin).user)
}

function spaceNotFound() {
    return new ServiceError('NOT FOUND', 'Fant ikke chatområdet')
}
