import '@ow-server-only'
import { planSpaceChanges, removeEveryoneBut } from './spaceChanges'
import { chatSpaceAdmins, chatSpaceStandingMembers } from '@/services/chat/spaces/admins'
import { chatSpaceNotificationOperations } from '@/services/chat/spaces/notifications/operations'
import { userPartitions } from '@/services/users/constants'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import { and } from '@prisma/orm-postgres/orm-client'
import type { ActualRoom, ActualSpace, WantedRoom, WantedSpace } from './spaceChanges'
import type { Homeserver } from './client'
import type { ReadUserIdsOfChatSpace } from '@/services/chat/spaces/admins'
import type { SyncReport } from './report'
import type { ChatSpace, ChatSpaceRoom } from '@/prisma-generated-pn-types'

export async function syncSpaces(homeserver: Homeserver, report: SyncReport): Promise<void> {
    const spaces = await prisma8Of(prisma).orm.public.ChatSpace.orderBy(({ id }) => id.asc()).all()
    for (const space of spaces) {
        try {
            if (space.destroyedAt) await destroySpace(homeserver, space, report)
            else await syncSpace(homeserver, space, report)
        } catch (error) {
            report.refuse(`sync the space ${space.name}`, error)
        }
    }
}

async function syncSpace(homeserver: Homeserver, space: ChatSpace, report: SyncReport): Promise<void> {
    const spaceRoomId = space.matrixRoomId ?? await createSpace(homeserver, space)

    await destroyRoomsMarkedDestroyed(homeserver, space, spaceRoomId, report)
    await createRoomsNotYetMade(homeserver, space, spaceRoomId, report)

    const admins = await readChatUsers(chatSpaceAdmins[space.purpose], space)
    const standingMembers = await readChatUsers(chatSpaceStandingMembers[space.purpose], space)
    await giveMemberRows(space, [...admins, ...standingMembers])

    const wanted = await readWantedSpace(homeserver, space, admins)
    const actual = await readActualSpace(homeserver, spaceRoomId, wanted.rooms, report)

    await report.carryOutAll(planSpaceChanges(homeserver, wanted, actual))
}

/** The row stays until the space and its rooms are emptied, so a later run takes up what this one could not do. */
async function destroySpace(homeserver: Homeserver, space: ChatSpace, report: SyncReport): Promise<void> {
    if (space.matrixRoomId !== null) {
        const emptied = await tryToEmptyAndLeave(homeserver, space.matrixRoomId, report)
        if (!emptied) return

        const rooms = await prisma8Of(prisma).orm.public.ChatSpaceRoom.where({ spaceId: space.id }).all()
        for (const room of rooms) {
            const destroyed = await tryToDestroyRoom(homeserver, room, report)
            if (!destroyed) return
        }
    }
    await prisma.$transaction(async tx => {
        const { mentionsNotificationChannelId, allNotificationChannelId } = await orNotFound(
            prisma8Of(tx).orm.public.ChatSpace
                .whereUnique({ id: space.id })
                .select('mentionsNotificationChannelId', 'allNotificationChannelId')
                .deleteFirst()
        )
        await chatSpaceNotificationOperations.internal.destroyChannels.internalCall({
            prisma: tx,
            params: { mentionsNotificationChannelId, allNotificationChannelId },
        })
    })
}

async function destroyRoomsMarkedDestroyed(
    homeserver: Homeserver,
    space: ChatSpace,
    spaceRoomId: string,
    report: SyncReport,
): Promise<void> {
    const rooms = await prisma8Of(prisma).orm.public.ChatSpaceRoom
        .where({ spaceId: space.id })
        .where(({ destroyedAt }) => destroyedAt.isNotNull())
        .all()
    for (const room of rooms) {
        const { matrixRoomId } = room
        const unlisted = matrixRoomId === null || await report.carryOut({
            what: `unlist ${matrixRoomId}`,
            run: () => homeserver.unlistRoom(spaceRoomId, matrixRoomId),
        })
        if (unlisted) await tryToDestroyRoom(homeserver, room, report)
    }
}

async function tryToDestroyRoom(homeserver: Homeserver, room: ChatSpaceRoom, report: SyncReport): Promise<boolean> {
    if (room.matrixRoomId !== null) {
        const closed = room.isPrivate || await tryToClose(homeserver, room.matrixRoomId, report)
        if (!closed) return false
        const emptied = await tryToEmptyAndLeave(homeserver, room.matrixRoomId, report)
        if (!emptied) return false
    }
    await orNotFound(prisma8Of(prisma).orm.public.ChatSpaceRoom.whereUnique({ id: room.id }).select('id').deleteFirst())
    return true
}

/** So that no member of the space lets themselves in while the room is emptied. */
async function tryToClose(homeserver: Homeserver, roomId: string, report: SyncReport): Promise<boolean> {
    const botHasLeftIt = await homeserver.readRoom(roomId) === null
    return botHasLeftIt || report.carryOut({ what: `close ${roomId}`, run: () => homeserver.closeRoom(roomId) })
}

async function tryToEmptyAndLeave(homeserver: Homeserver, roomId: string, report: SyncReport): Promise<boolean> {
    const room = await homeserver.readRoom(roomId)
    // The bot left it on an earlier run.
    if (!room) return true

    const { invitedUserIds } = room
    const membersWithoutBot = withoutBot(homeserver, room.joinedUserIds)
    const emptied = await report.carryOutAll(
        removeEveryoneBut([], homeserver, { id: roomId, membersWithoutBot, invitedUserIds })
    )
    if (!emptied) return false
    return report.carryOut({ what: `leave ${roomId}`, run: () => homeserver.leave(roomId) })
}

async function createSpace(homeserver: Homeserver, space: ChatSpace): Promise<string> {
    const roomId = await homeserver.createSpace(space.name)
    await orNotFound(prisma8Of(prisma).orm.public.ChatSpace
        .whereUnique({ id: space.id })
        .select('id')
        .updateFirst({ matrixRoomId: roomId }))
    return roomId
}

async function createRoomsNotYetMade(
    homeserver: Homeserver,
    space: ChatSpace,
    spaceRoomId: string,
    report: SyncReport,
): Promise<void> {
    const { ChatSpaceRoom } = prisma8Of(prisma).orm.public
    const rooms = await ChatSpaceRoom
        .where({ spaceId: space.id, matrixRoomId: null, destroyedAt: null })
        .select('id', 'name', 'isPrivate')
        .orderBy(({ id }) => id.asc())
        .all()
    for (const room of rooms) {
        await report.carryOut({
            what: `make the room ${room.name}`,
            run: async () => {
                const { name, isPrivate } = room
                const matrixRoomId = await homeserver.createRoom({ name, spaceRoomId, isPrivate })
                await orNotFound(ChatSpaceRoom.whereUnique({ id: room.id }).select('id').updateFirst({ matrixRoomId }))
            },
        })
    }
}

type ChatUserId = { id: number }

async function readChatUsers(readUserIds: ReadUserIdsOfChatSpace | undefined, space: ChatSpace): Promise<ChatUserId[]> {
    const userIds = await readUserIds?.({ prisma, spaceId: space.id }) ?? []
    return prisma8Of(prisma).orm.public.ChatUser
        .where({ deactivatedAt: null })
        .where(({ userId }) => userId.in(userIds))
        .select('id')
        .all()
}

/** A row is only ever given here, so one who is an admin or a standing member no longer stays until they are removed. */
async function giveMemberRows(space: ChatSpace, chatUsers: ChatUserId[]): Promise<void> {
    await prisma8Of(prisma).orm.public.ChatSpaceMember.createAndCount(
        chatUsers.map(chatUser => ({ spaceId: space.id, chatUserId: chatUser.id })),
        { onConflict: 'skip' },
    )
}

async function readWantedSpace(homeserver: Homeserver, space: ChatSpace, admins: ChatUserId[]): Promise<WantedSpace> {
    const adminIds = admins.map(admin => admin.id)
    const read = await prisma8Of(prisma).orm.public.ChatSpaceMember
        .where({ spaceId: space.id })
        .where(({ chatUser }) => chatUser.some(({ deactivatedAt, user, syncedName }) => and(
            deactivatedAt.isNull(),
            user.some(userPartitions.unarchived),
            // An account that has been given no name is not on the homeserver yet, see accounts.ts.
            syncedName.isNotNull(),
        )))
        .select('chatUserId')
        .include('chatUser', chatUser => chatUser.select('localpart'))
        .all()
    const members = read.map(member => linked('ChatSpaceMember', member))
    const userIdOf = (member: typeof members[number]) => homeserver.userIdOf(member.chatUser.localpart)
    const memberUserIds = members.map(userIdOf)

    return {
        name: space.name,
        members: memberUserIds,
        admins: members.filter(member => adminIds.includes(member.chatUserId)).map(userIdOf),
        rooms: await readWantedRooms(homeserver, space, memberUserIds),
    }
}

async function readWantedRooms(homeserver: Homeserver, space: ChatSpace, memberUserIds: string[]): Promise<WantedRoom[]> {
    const rooms = await prisma8Of(prisma).orm.public.ChatSpaceRoom
        .where({ spaceId: space.id, destroyedAt: null })
        .select('matrixRoomId', 'name', 'isPrivate')
        .include('pickedMembers', picked => picked
            .select('id')
            .include('spaceMember', member => member
                .select('id')
                .include('chatUser', chatUser => chatUser.select('localpart'))))
        .orderBy(({ id }) => id.asc())
        .all()
    return rooms.map(room => linked('ChatSpaceRoom', room)).flatMap(({ matrixRoomId, name, isPrivate, pickedMembers }) => {
        if (matrixRoomId === null) return []
        const pickedUserIds = pickedMembers.map(({ spaceMember }) => homeserver.userIdOf(spaceMember.chatUser.localpart))
        return [{
            id: matrixRoomId,
            name,
            isPrivate,
            pickedMembers: pickedUserIds.filter(userId => memberUserIds.includes(userId)),
        }]
    })
}

async function readActualSpace(
    homeserver: Homeserver,
    spaceRoomId: string,
    wantedRooms: WantedRoom[],
    report: SyncReport,
): Promise<ActualSpace> {
    const space = await homeserver.readRoom(spaceRoomId)
    if (!space) throw new Error(`The bot cannot read the space ${spaceRoomId}`)

    const rooms: ActualRoom[] = []
    for (const { id } of wantedRooms) {
        const room = await homeserver.readRoom(id)
        if (!room) {
            report.refuse(`read the room ${id}`, 'the bot is not in it')
            continue
        }
        rooms.push({
            id,
            name: room.name,
            membersWithoutBot: withoutBot(homeserver, room.joinedUserIds),
            invitedUserIds: room.invitedUserIds,
            levels: room.levels,
        })
    }

    return {
        id: spaceRoomId,
        name: space.name,
        membersWithoutBot: withoutBot(homeserver, space.joinedUserIds),
        invitedUserIds: space.invitedUserIds,
        listedRoomIds: space.listedRoomIds,
        rooms,
    }
}

function withoutBot(homeserver: Homeserver, userIds: string[]): string[] {
    return userIds.filter(userId => userId !== homeserver.botUserId)
}
