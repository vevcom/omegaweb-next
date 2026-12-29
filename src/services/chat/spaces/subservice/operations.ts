import '@ow-server-only'
import { chatSpaceContract, chatSpaceInternalContract, chatSpaceNameContract } from './contract'
import { chatSpaceNotificationOperations } from '@/services/chat/spaces/notifications/operations'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { reserveId } from '@/lib/reserveId'
import { userBasicFields } from '@/services/users/constants'
import { userOperations } from '@/services/users/operations'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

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
            return await prisma8Of(prisma).orm.public.ChatSpace.create({
                id,
                purpose: params.purpose,
                name: data.name,
                ...notificationChannelIds,
            })
        },
    }),

    read: defineSubOperation(chatSpaceContract.read, {
        read: true,
        operation: async ({ prisma, params }) => {
            const space = await liveSpace(prisma, params).first()
            if (!space) throw new ServiceError('NOT FOUND', 'Fant ikke chatområdet')
            return space
        },
    }),

    readMembers: defineSubOperation(chatSpaceContract.readMembers, {
        read: true,
        operation: async ({ prisma, params }) => {
            const members = await prisma8Of(prisma).orm.public.ChatSpaceMember
                .where({ spaceId: params.spaceId })
                .orderBy(({ createdAt }) => createdAt.asc())
                .select('id')
                .include('chatUser', chatUser => chatUser
                    .select('syncedName')
                    .include('user', user => user.select(...userBasicFields)))
                .all()
            return members.flatMap(member => {
                const { user, syncedName } = linked('ChatSpaceMember', member).chatUser
                // The account of a deleted user stays without the user.
                return user ? [{ ...user, onHomeserver: syncedName !== null }] : []
            })
        },
    }),

    update: defineSubOperation(chatSpaceNameContract.update, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params, data }) => {
            const space = await orNotFound(liveSpace(prisma, params).updateFirst({ name: data.name }))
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
            await orNotFound(liveSpace(prisma, params).select('id').updateFirst({ destroyedAt: new Date() }))
        },
    }),

    /**
     * A page of those who can be added to a space, as the user list reads its pages: everyone with
     * a chat account, which is whom `addMembers` takes. A former student is among them, whom the
     * user list itself only shows to a user admin.
     */
    readAddableUsers: defineSubOperation(chatSpaceContract.readAddableUsers, {
        read: true,
        operation: ({ prisma, params }) => userOperations.internal.readPageOf.internalCall({
            prisma,
            params: { paging: params.paging, withChatAccount: true },
        }),
    }),

    addMembers: defineSubOperation(chatSpaceContract.addMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const { ChatUser, ChatSpaceMember } = prisma8Of(prisma).orm.public
            const chatUsers = await ChatUser
                .where(({ userId }) => userId.in(data.userIds))
                .where({ deactivatedAt: null })
                .select('id')
                .all()
            if (chatUsers.length < new Set(data.userIds).size) {
                throw new ServiceError('BAD DATA', 'Bare de som har logget inn på chatten kan legges til')
            }
            await ChatSpaceMember.createAndCount(
                chatUsers.map(chatUser => ({ spaceId: params.spaceId, chatUserId: chatUser.id })),
                { onConflict: 'skip' },
            )
        },
    }),

    /** The chat sync puts an admin of the space who is removed back. */
    removeMembers: defineSubOperation(chatSpaceContract.removeMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await spaceMembersAmong(prisma, params.spaceId, data.userIds).deleteAndCount()
        },
    }),

    readRooms: defineSubOperation(chatSpaceContract.readRooms, {
        read: true,
        operation: async ({ prisma, params }) => {
            const rooms = await prisma8Of(prisma).orm.public.ChatSpaceRoom
                .where({ spaceId: params.spaceId, destroyedAt: null })
                .orderBy(({ id }) => id.asc())
                .select('id', 'name', 'matrixRoomId', 'isPrivate')
                .include('pickedMembers', pickedMembers => pickedMembers
                    .orderBy(({ createdAt }) => createdAt.asc())
                    .select('id')
                    .include('spaceMember', spaceMember => spaceMember
                        .select('id')
                        .include('chatUser', chatUser => chatUser
                            .select('id')
                            .include('user', user => user.select(...userBasicFields)))))
                .all()
            return rooms.map(row => {
                const { matrixRoomId, pickedMembers, ...room } = linked('ChatSpaceRoom', row)
                return {
                    ...room,
                    onHomeserver: matrixRoomId !== null,
                    pickedMembers: pickedMembers.flatMap(({ spaceMember }) => spaceMember.chatUser.user ?? []),
                }
            })
        },
    }),

    createRoom: defineSubOperation(chatSpaceContract.createRoom, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const space = await liveSpace(prisma, params).select('id').first()
            if (!space) throw new ServiceError('NOT FOUND', 'Fant ikke chatområdet')
            return await prisma8Of(prisma).orm.public.ChatSpaceRoom.create({
                spaceId: space.id,
                name: data.name,
                isPrivate: data.isPrivate,
            })
        },
    }),

    updateRoom: defineSubOperation(chatSpaceContract.updateRoom, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            liveRoom(prisma, params).updateFirst({ name: data.name })
        ),
    }),

    destroyRoom: defineSubOperation(chatSpaceContract.destroyRoom, {
        read: false,
        operation: async ({ prisma, params }) => {
            await orNotFound(liveRoom(prisma, params).select('id').updateFirst({ destroyedAt: new Date() }))
        },
    }),

    addRoomMembers: defineSubOperation(chatSpaceContract.addRoomMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            const room = await liveRoom(prisma, params).select('isPrivate').first()
            if (!room) throw new ServiceError('NOT FOUND', 'Fant ikke rommet')
            if (!room.isPrivate) throw new ServiceError('BAD DATA', 'Alle i chatområdet kan gå inn i dette rommet')

            const spaceMembers = await spaceMembersAmong(prisma, params.spaceId, data.userIds).select('id').all()
            if (spaceMembers.length < new Set(data.userIds).size) {
                throw new ServiceError('BAD DATA', 'Bare medlemmer av chatområdet kan legges til i et privat rom')
            }
            await prisma8Of(prisma).orm.public.ChatSpaceRoomMember.createAndCount(
                spaceMembers.map(spaceMember => ({ roomId: params.roomId, spaceMemberId: spaceMember.id })),
                { onConflict: 'skip' },
            )
        },
    }),

    removeRoomMembers: defineSubOperation(chatSpaceContract.removeRoomMembers, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            await prisma8Of(prisma).orm.public.ChatSpaceRoomMember
                .where({ roomId: params.roomId })
                .where(({ room }) => room.some({ spaceId: params.spaceId, destroyedAt: null }))
                .where(({ spaceMember }) => spaceMember.some(
                    ({ chatUser }) => chatUser.some(({ userId }) => userId.in(data.userIds))
                ))
                .deleteAndCount()
        },
    }),
} as const

function liveSpace(prisma: PrismaPossibleTransaction<false>, { spaceId }: { spaceId: number }) {
    return prisma8Of(prisma).orm.public.ChatSpace.whereUnique({ id: spaceId }).where({ destroyedAt: null })
}

function liveRoom(prisma: PrismaPossibleTransaction<false>, { spaceId, roomId }: { spaceId: number, roomId: number }) {
    return prisma8Of(prisma).orm.public.ChatSpaceRoom.whereUnique({ id: roomId }).where({ spaceId, destroyedAt: null })
}

function spaceMembersAmong(prisma: PrismaPossibleTransaction<false>, spaceId: number, userIds: number[]) {
    return prisma8Of(prisma).orm.public.ChatSpaceMember
        .where({ spaceId })
        .where(({ chatUser }) => chatUser.some(({ userId }) => userId.in(userIds)))
}
