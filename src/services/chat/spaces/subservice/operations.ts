import '@ow-server-only'
import { chatSpaceContract, chatSpaceInternalContract, chatSpaceNameContract } from './contract'
import { chatSpaceNotificationOperations } from '@/services/chat/spaces/notifications/operations'
import { reserveId } from '@/lib/reserveId'
import { userOperations } from '@/services/users/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'

const liveSpace = (spaceId: number) => ({ id: spaceId, destroyedAt: null })
const userOverview = { id: true, username: true, firstname: true, lastname: true } as const
const liveRoom = ({ spaceId, roomId }: { spaceId: number, roomId: number }) => ({ id: roomId, spaceId, destroyedAt: null })

/** These only write rows. The chat sync (src/lib/chatSync) makes the homeserver follow. */
export const chatSpaceOperations = {
    create: defineSubOperation(chatSpaceInternalContract.create, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const id = await reserveId(prisma, 'ChatSpace')
            const notificationChannelIds = await chatSpaceNotificationOperations.internal.createChannels.internalCall({
                params: { spaceId: id },
                data: { name: data.name },
            })
            return prisma.chatSpace.create({
                data: { id, purpose: params.purpose, name: data.name, ...notificationChannelIds },
            })
        },
    }),

    read: defineSubOperation(chatSpaceContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            const space = await prisma.chatSpace.findFirst({ where: liveSpace(params.spaceId) })
            if (!space) throw new ServiceError('NOT FOUND', 'Fant ikke chatområdet')
            return space
        },
    }),

    readMembers: defineSubOperation(chatSpaceContract.readMembers, {
        read: true,
        operation: async ({ prisma, params }) => {
            const members = await prisma.chatSpaceMember.findMany({
                where: { spaceId: params.spaceId, chatUser: { user: { isNot: null } } },
                select: {
                    chatUser: {
                        select: {
                            syncedName: true,
                            user: { select: userOverview },
                        },
                    },
                },
                orderBy: { createdAt: 'asc' },
            })
            return members.map(({ chatUser }) => ({ ...chatUser.user!, onHomeserver: chatUser.syncedName !== null }))
        },
    }),

    update: defineSubOperation(chatSpaceNameContract.update, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const space = await prisma.chatSpace.update({
                where: liveSpace(params.spaceId),
                data: { name: data.name },
            })
            await chatSpaceNotificationOperations.internal.renameChannels.internalCall({
                params: { spaceId: space.id },
                data: { name: space.name },
            })
            return space
        },
    }),

    destroy: defineSubOperation(chatSpaceContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.chatSpace.update({ where: liveSpace(params.spaceId), data: { destroyedAt: new Date() } })
        },
    }),

    /**
     * A page of those who can be added to a space, as the user list reads its pages: everyone with
     * a chat account, which is whom `addMembers` takes. A former student is among them, whom the
     * user list itself only shows to a user admin.
     */
    readAddableUsers: defineSubOperation(chatSpaceContract.readAddableUsers, {
        read: false,
        operation: ({ prisma, params }) => userOperations.internal.readPageOf.internalCall({
            prisma,
            params: { paging: params.paging, withChatAccount: true },
        }),
    }),

    addMembers: defineSubOperation(chatSpaceContract.addMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const chatUsers = await prisma.chatUser.findMany({
                where: { userId: { in: data.userIds }, deactivatedAt: null },
                select: { id: true },
            })
            if (chatUsers.length < new Set(data.userIds).size) {
                throw new ServiceError('BAD DATA', 'Bare de som har logget inn på chatten kan legges til')
            }
            await prisma.chatSpaceMember.createMany({
                data: chatUsers.map(chatUser => ({ spaceId: params.spaceId, chatUserId: chatUser.id })),
                skipDuplicates: true,
            })
        },
    }),

    /** The chat sync puts an admin of the space who is removed back. */
    removeMembers: defineSubOperation(chatSpaceContract.removeMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.chatSpaceMember.deleteMany({
                where: { spaceId: params.spaceId, chatUser: { userId: { in: data.userIds } } },
            })
        },
    }),

    readRooms: defineSubOperation(chatSpaceContract.readRooms, {
        read: true,
        operation: async ({ prisma, params }) => {
            const rooms = await prisma.chatSpaceRoom.findMany({
                where: { spaceId: params.spaceId, destroyedAt: null },
                select: {
                    id: true,
                    name: true,
                    matrixRoomId: true,
                    isPrivate: true,
                    pickedMembers: {
                        select: { spaceMember: { select: { chatUser: { select: { user: { select: userOverview } } } } } },
                        orderBy: { createdAt: 'asc' },
                    },
                },
                orderBy: { id: 'asc' },
            })
            return rooms.map(({ matrixRoomId, pickedMembers, ...room }) => ({
                ...room,
                onHomeserver: matrixRoomId !== null,
                pickedMembers: pickedMembers.flatMap(({ spaceMember }) => spaceMember.chatUser.user ?? []),
            }))
        },
    }),

    createRoom: defineSubOperation(chatSpaceContract.createRoom, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const space = await prisma.chatSpace.findFirst({ where: liveSpace(params.spaceId), select: { id: true } })
            if (!space) throw new ServiceError('NOT FOUND', 'Fant ikke chatområdet')
            return prisma.chatSpaceRoom.create({ data: { spaceId: space.id, name: data.name, isPrivate: data.isPrivate } })
        },
    }),

    updateRoom: defineSubOperation(chatSpaceContract.updateRoom, {
        read: false,
        operation: ({ prisma, params, data }) => prisma.chatSpaceRoom.update({
            where: liveRoom(params),
            data: { name: data.name },
        }),
    }),

    destroyRoom: defineSubOperation(chatSpaceContract.destroyRoom, {
        read: false,
        operation: async ({ prisma, params }) => {
            await prisma.chatSpaceRoom.update({ where: liveRoom(params), data: { destroyedAt: new Date() } })
        },
    }),

    addRoomMembers: defineSubOperation(chatSpaceContract.addRoomMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const room = await prisma.chatSpaceRoom.findFirst({ where: liveRoom(params), select: { isPrivate: true } })
            if (!room) throw new ServiceError('NOT FOUND', 'Fant ikke rommet')
            if (!room.isPrivate) throw new ServiceError('BAD DATA', 'Alle i chatområdet kan gå inn i dette rommet')

            const spaceMembers = await prisma.chatSpaceMember.findMany({
                where: { spaceId: params.spaceId, chatUser: { userId: { in: data.userIds } } },
                select: { id: true },
            })
            if (spaceMembers.length < new Set(data.userIds).size) {
                throw new ServiceError('BAD DATA', 'Bare medlemmer av chatområdet kan legges til i et privat rom')
            }
            await prisma.chatSpaceRoomMember.createMany({
                data: spaceMembers.map(spaceMember => ({ roomId: params.roomId, spaceMemberId: spaceMember.id })),
                skipDuplicates: true,
            })
        },
    }),

    removeRoomMembers: defineSubOperation(chatSpaceContract.removeRoomMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma.chatSpaceRoomMember.deleteMany({
                where: { room: liveRoom(params), spaceMember: { chatUser: { userId: { in: data.userIds } } } },
            })
        },
    }),
} as const
