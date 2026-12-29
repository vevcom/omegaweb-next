import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'
import { texts } from '@/services/groups/texts'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { afterEach, describe, expect, test } from '@jest/globals'

const session = Session.fromJsObject({
    memberships: [],
    permissions: ['MANUAL_GROUP_ADMIN'],
    user: null,
})

/**
 * A manual group sitting one order behind omega with one active member there - a group that has not
 * been migrated yet, and has not been pensioned either.
 */
async function createGroupBehindCurrentOrder(shortName: string) {
    const { order: currentOrder } = await omegaOrderOperations.readCurrent.internalCall({})

    const manualGroup = await manualGroupOperations.create({
        data: { name: `Gruppe ${shortName}`, shortName },
        session,
    })

    const user = await prisma.user.create({
        data: {
            username: `pension-${shortName}`,
            email: `pension-${shortName}@omega.ntnu.no`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })

    await prisma.group.update({
        where: { id: manualGroup.groupId },
        data: { order: currentOrder - 1 },
    })
    await prisma.membership.create({
        data: {
            groupId: manualGroup.groupId,
            userId: user.id,
            order: currentOrder - 1,
            active: true,
            admin: true,
        },
    })

    return { ...manualGroup, currentOrder, userId: user.id }
}

afterEach(async () => {
    await prisma.membership.deleteMany()
    await prisma.manualGroup.deleteMany()
    await prisma.group.deleteMany({ where: { groupType: 'MANUAL_GROUP' } })
    await prisma.user.deleteMany({ where: { username: { startsWith: 'pension-' } } })
})

describe('pensioning groups', () => {
    test('a group that is not pensioned cannot be restored', async () => {
        const { groupId, currentOrder } = await createGroupBehindCurrentOrder('ikke-pensjonert')

        const restore = manualGroupOperations.pension({
            params: { groupId },
            data: { pensioned: false },
            session,
        })
        await expect(restore).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: texts.isNotPensioned }],
        })

        // The group must not have been pulled up to the current order behind its own memberships.
        const group = await prisma.group.findUniqueOrThrow({ where: { id: groupId } })
        expect(group.order).toEqual(currentOrder - 1)
        expect(await prisma.membership.count({
            where: { groupId, active: true, order: { lt: group.order } },
        })).toEqual(0)
    })

    test('pensioning ends the memberships, and restoring brings the group to the current order', async () => {
        const { groupId, currentOrder } = await createGroupBehindCurrentOrder('pensjonert')

        await manualGroupOperations.pension({
            params: { groupId },
            data: { pensioned: true },
            session,
        })

        expect(await prisma.group.findUniqueOrThrow({ where: { id: groupId } }))
            .toMatchObject({ pensioned: true })
        expect(await prisma.membership.count({ where: { groupId, active: true } })).toEqual(0)

        await manualGroupOperations.pension({
            params: { groupId },
            data: { pensioned: false },
            session,
        })

        expect(await prisma.group.findUniqueOrThrow({ where: { id: groupId } }))
            .toMatchObject({ pensioned: false })
        expect(await prisma.group.findUniqueOrThrow({ where: { id: groupId } }))
            .toMatchObject({ order: currentOrder })
        expect(await prisma.membership.count({ where: { groupId, active: true } })).toEqual(0)
    })

    test('a group is not migrated without an admin, nor at all once it is pensioned', async () => {
        const { groupId, currentOrder, userId } = await createGroupBehindCurrentOrder('uten-admin')
        const permittedGroupAdmin = Session.fromJsObject({
            user: await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userPrivateSelection }),
            permissions: ['MANUAL_GROUP_ADMIN'],
            memberships: [{ groupId, order: currentOrder - 1, active: true, admin: true }],
        })
        const migrate = () => manualGroupOperations.migrateGroup({
            params: { groupId },
            data: { keep: [{ userId, admin: false }] },
            session: permittedGroupAdmin,
        })
        await expect(migrate()).rejects.toMatchObject({
            errorCode: 'BAD PARAMETERS',
            errors: [{ message: texts.adminRequired(currentOrder) }],
        })

        await manualGroupOperations.pension({ params: { groupId }, data: { pensioned: true }, session })
        await expect(migrate()).rejects.toMatchObject({
            errorCode: 'UNAUTHORIZED',
            errors: [{ message: texts.isPensioned }],
        })
    })

    test('pensioning invalidates the sessions of the members it removes', async () => {
        const { groupId, userId } = await createGroupBehindCurrentOrder('sesjoner')

        const { sid, contentRevision } = await sessionTokenOf(userId, 'credentials')

        await manualGroupOperations.pension({
            params: { groupId },
            data: { pensioned: true },
            session,
        })

        // A JWT issued before this carries the membership as active, so it has to be read again.
        const after = await prisma.loginSession.findUniqueOrThrow({ where: { id: sid } })
        expect(after.contentRevision).toBeGreaterThan(contentRevision)
    })
})
