import '@ow-server-only'
import { committeeContract } from './contract'
import { linked } from '@/prisma/linked'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementChatSpaces } from '@/services/chat/spaces/implement'
import { isGroupPensioned } from '@/services/groups/groupChecks'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { or } from '@prisma/orm-postgres/orm-client'
import type { PrismaPossibleTransaction } from '@/services/serviceOperation'

const implemented = implementChatSpaces(committeeContract.chatSpace, {
    purpose: 'COMMITTEE',
    ownershipCheck: async ({ prisma, params, implementationParams }) =>
        (await readLiveChatSpaceId(prisma, implementationParams.groupId)) === params.spaceId,
    authorizerData: ({ implementationParams }) => implementationParams,
})

async function readLiveChatSpaceId(prisma: PrismaPossibleTransaction<false>, groupId: number): Promise<number | null> {
    const committee = await prisma8Of(prisma).orm.public.Committee
        .where({ groupId })
        .select('id')
        .include('chatSpace', chatSpace => chatSpace.select('id', 'destroyedAt'))
        .first()
    const space = committee?.chatSpace
    return space?.destroyedAt === null ? space.id : null
}

const create = defineOperation(committeeContract.createChatSpace, {
    read: false,
    authorizerData: async ({ params, prisma }) => ({
        groupId: params.groupId,
        pensioned: await isGroupPensioned(prisma, params.groupId),
    }),
    transaction: 'OPENS',
    operation: ({ prisma, params }) => prisma.$transaction(async tx => {
        const { Committee } = prisma8Of(tx).orm.public
        const committee = await Committee.where({ groupId: params.groupId }).select('id', 'name').firstOrThrow()
        const space = await implemented.internal.create.internalCall({ prisma: tx, data: { name: committee.name } })
        // One statement, so that two who create at once do not both leave a space behind.
        const committeesGivenTheSpace = await Committee
            .where({ id: committee.id })
            .where(({ chatSpaceId, chatSpace }) => or(
                chatSpaceId.isNull(),
                chatSpace.some(({ destroyedAt }) => destroyedAt.isNotNull()),
            ))
            .updateAndCount({ chatSpaceId: space.id })
        if (committeesGivenTheSpace === 0) throw new ServiceError('BAD DATA', 'Komiteen har allerede et chatområde')
        return space
    }),
})

type MemberOfCommittee = { id: number, username: string, firstname: string, lastname: string }

export type CommitteeChatSpacePerson = MemberOfCommittee & {
    /** ACTIVE members are in the space by themselves. OUTSIDE is one with no membership in the committee. */
    standing: 'ACTIVE' | 'INACTIVE' | 'OUTSIDE',
    /** The latest order they were a member in. Null for one outside the committee. */
    latestOrder: number | null,
    isInSpace: boolean,
    hasChatAccount: boolean,
}

/** Null when the committee has no space. */
const read = defineOperation(committeeContract.readChatSpace, {
    read: true,
    authorizerData: ({ params }) => params,
    operation: async ({ prisma, params }) => {
        const spaceId = await readLiveChatSpaceId(prisma, params.groupId)
        if (spaceId === null) return null

        const [space, rooms, members, memberships] = await Promise.all([
            implemented.internal.read.internalCall({ prisma, params: { spaceId } }),
            implemented.internal.readRooms.internalCall({ prisma, params: { spaceId } }),
            implemented.internal.readMembers.internalCall({ prisma, params: { spaceId } }),
            prisma8Of(prisma).orm.public.Membership
                .where({ groupId: params.groupId })
                .where(({ user }) => user.some({ archived: false }))
                .select('active', 'order')
                .include('user', user => user
                    .select('id', 'username', 'firstname', 'lastname')
                    .include('chatUser', chatUser => chatUser.select('deactivatedAt')))
                .orderBy([({ order }) => order.desc(), ({ position }) => position.asc(), ({ userId }) => userId.asc()])
                .all(),
        ])

        const userIdsInSpace = new Set(members.map(member => member.id))
        const peopleByUserId = new Map<number, CommitteeChatSpacePerson>()
        for (const membership of memberships) {
            const { active, order, user: { chatUser, ...user } } = linked('Membership', membership)
            const earlier = peopleByUserId.get(user.id)
            peopleByUserId.set(user.id, {
                ...user,
                standing: active || earlier?.standing === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
                latestOrder: earlier?.latestOrder ?? order,
                isInSpace: userIdsInSpace.has(user.id),
                hasChatAccount: chatUser !== null && chatUser.deactivatedAt === null,
            })
        }
        const peopleOutsideCommittee = members
            .filter(member => !peopleByUserId.has(member.id))
            .map(({ id, username, firstname, lastname }): CommitteeChatSpacePerson => ({
                id,
                username,
                firstname,
                lastname,
                standing: 'OUTSIDE',
                latestOrder: null,
                isInSpace: true,
                hasChatAccount: true,
            }))

        return {
            space: { id: space.id, name: space.name, onHomeserver: space.matrixRoomId !== null },
            rooms,
            members,
            people: [...Array.from(peopleByUserId.values()), ...peopleOutsideCommittee],
        }
    },
})

/** For the committee's own operations: its space is named for it, and goes when it does. */
export const chatSpaceOfCommittee = {
    rename: async (prisma: PrismaPossibleTransaction<false>, groupId: number, name: string) => {
        const spaceId = await readLiveChatSpaceId(prisma, groupId)
        if (spaceId !== null) await implemented.internal.update.internalCall({ prisma, params: { spaceId }, data: { name } })
    },
    destroy: async (prisma: PrismaPossibleTransaction<false>, groupId: number) => {
        const spaceId = await readLiveChatSpaceId(prisma, groupId)
        if (spaceId !== null) await implemented.internal.destroy.internalCall({ prisma, params: { spaceId } })
    },
}

export const committeeChatSpaceOperations = {
    read,
    create,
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
