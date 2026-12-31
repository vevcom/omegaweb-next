import { insertTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { groupOperations } from '@/services/groups/operations'
import { classOperations } from '@/services/groups/classes/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { afterEach, beforeEach, describe, expect, test } from '@jest/globals'
import type { UserFiltered } from '@/services/users/types'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const adminSession = Session.fromJsObject({
    memberships: [],
    permissions: ['MANUAL_GROUP_ADMIN'],
    user: null,
})

let groupId: number
let userId: number
let user: UserFiltered

/**
 * A logged-in user holding only the default permissions. `MANUAL_GROUP_USE` and `CLASS_USE` are
 * among them, which is the reason member reads take `USERS_USE` on top.
 */
function sessionOfVisitor() {
    return Session.fromJsObject({
        memberships: [],
        permissions: ['MANUAL_GROUP_USE', 'CLASS_USE'],
        user,
    })
}

beforeEach(async () => {
    const manualGroup = await manualGroupOperations.create({
        data: { name: 'Gruppe med leder', shortName: 'leder-test' },
        session: adminSession,
    })
    groupId = manualGroup.groupId

    const { order } = await omegaOrderOperations.readCurrent.internalCall({})
    const created = await insertTestUser('group-admin-test')
    user = created
    userId = created.id
    await prisma.membership.create({
        data: { groupId, userId, order, active: true, admin: true },
    })
})

afterEach(async () => {
    await prisma.membership.deleteMany()
    await prisma.manualGroup.deleteMany()
    await prisma.group.deleteMany({ where: { groupType: 'MANUAL_GROUP' } })
    await prisma.user.deleteMany({ where: { username: 'group-admin-test' } })
})

/** The group's own admin, as their session looks once the membership is in the JWT. */
function sessionOfGroupAdmin() {
    return Session.fromJsObject({
        memberships: [{ groupId, admin: true, active: true, order: 0 }],
        permissions: ['MANUAL_GROUP_USE'],
        user,
    })
}

describe('reading the members of a managed group', () => {
    test('a group admin may read the members they manage', async () => {
        const members = await manualGroupOperations.readMembers({
            params: { groupId },
            session: sessionOfGroupAdmin(),
        })
        expect(members.map(member => member.userId)).toContain(userId)
    })

    test('the group permission alone is not enough - it takes USERS_USE too', async () => {
        const read = manualGroupOperations.readMembers({
            params: { groupId },
            session: sessionOfVisitor(),
        })
        await expect(read).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('being admin of one group does not open another', async () => {
        const otherGroup = await manualGroupOperations.create({
            data: { name: 'Annen gruppe', shortName: 'annen-test' },
            session: adminSession,
        })

        const read = manualGroupOperations.readMembers({
            params: { groupId: otherGroup.groupId },
            session: sessionOfGroupAdmin(),
        })
        await expect(read).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })

    test('classes keep the permission-only authorizer, so a default read is not a roster', async () => {
        const classGroup = await prisma.class.findFirstOrThrow({ select: { groupId: true } })

        const read = classOperations.readMembers({
            params: { groupId: classGroup.groupId },
            session: sessionOfVisitor(),
        })
        await expect(read).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
    })
})

describe('reading the memberships of a user', () => {
    const { readMembershipsOfUser } = manualGroupOperations
    const readBy = (reader: Partial<UserFiltered>, permissions: Permission[]) => readMembershipsOfUser({
        params: { userId },
        session: testSession({ user: { ...user, ...reader }, permissions }),
    })

    test('the user reads their own with no permission', async () => {
        await expect(readBy({}, [])).resolves.toMatchObject([{ groupId }])
    })

    test('another user takes USERS_USE beside the permission of the group type', async () => {
        const other = { id: userId + 1 }
        await expect(readBy(other, ['MANUAL_GROUP_USE'])).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(readBy(other, ['USERS_USE'])).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(readBy(other, ['MANUAL_GROUP_USE', 'USERS_USE'])).resolves.toMatchObject([{ groupId }])
    })
})

describe('reading the groups of a user', () => {
    const readGroupsOfUser = (session: AnySession) => groupOperations.readGroupsOfUser({ params: { userId }, session })

    test('the user reads their own with no permission', async () => {
        await expect(readGroupsOfUser(testSession({ user }))).resolves.toMatchObject([{ id: groupId }])
    })

    test('another user does not, nor a visitor, whatever users and groups they may read', async () => {
        const permissions: Permission[] = ['USERS_USE', 'MANUAL_GROUP_USE', 'CLASS_USE']
        await expect(readGroupsOfUser(testSession({ user: { ...user, id: userId + 1 }, permissions })))
            .rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(readGroupsOfUser(testSession({ permissions })))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
    })
})
