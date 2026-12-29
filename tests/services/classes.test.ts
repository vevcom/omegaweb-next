import { sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { prisma } from '@/prisma-pn-client-instance'
import { classOperations } from '@/services/groups/classes/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userOperations } from '@/services/users/operations'
import { queriesWaitForALock } from 'tests/eventLock'
import { beforeAll, beforeEach, describe, expect, test } from '@jest/globals'
import type { ClassLevel } from '@/prisma-generated-pn-types'

type MembershipExtras = { active?: boolean, admin?: boolean, title?: string }

let counter = 0
let order: number
let groupIdOf: Record<ClassLevel, number>

async function createUser() {
    const username = `klasse${++counter}`
    const { id } = await userOperations.create.internalCall({
        data: { username, email: `${username}@example.com`, firstname: 'Test', lastname: 'Testesen' },
    })
    return id
}

const placeIn = (
    userId: number,
    level: ClassLevel,
    atOrder: number,
    more: MembershipExtras = {},
) => prisma.membership.create({
    data: { userId, groupId: groupIdOf[level], order: atOrder, active: true, admin: false, ...more },
})

async function createIn(level: ClassLevel, atOrder: number, more: MembershipExtras = {}) {
    const userId = await createUser()
    await placeIn(userId, level, atOrder, more)
    return userId
}

/** Each class the user has been in, oldest first. */
async function classesOf(userId: number) {
    const memberships = await prisma.membership.findMany({
        where: { userId, group: { groupType: 'CLASS' } },
        orderBy: [{ order: 'asc' }, { groupId: 'asc' }],
        select: { order: true, active: true, group: { select: { class: { select: { level: true } } } } },
    })
    return memberships.map(({ group, ...membership }) => (
        [group.class?.level, membership.order, membership.active ? 'active' : 'inactive']
    ))
}

const change = (userId: number, level: ClassLevel, atOrder?: number) => classOperations.changeClassOfUser.internalCall({
    params: { userId, order: atOrder },
    data: { level },
})

const revisionOf = async (sessionId: string) => (
    await prisma.loginSession.findUniqueOrThrow({ where: { id: sessionId } })
).contentRevision

const bump = () => classOperations.bumpClasses.internalCall({})

beforeAll(async () => {
    order = (await omegaOrderOperations.readCurrent.internalCall({})).order
    const [ONE, TWO, THREE, FOUR, FIVE, GRADUATED] = await Promise.all(
        (['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'GRADUATED'] as const).map(async level => (
            (await classOperations.read.internalCall({ params: { level } })).groupId
        ))
    )
    groupIdOf = { ONE, TWO, THREE, FOUR, FIVE, GRADUATED }
})

beforeEach(async () => {
    await prisma.membership.deleteMany({ where: { group: { groupType: 'CLASS' } } })
})

describe('the bump of the classes', () => {
    test('moves everyone behind up one class, and keeps the old membership as history', async () => {
        const first = await createIn('ONE', order - 1)
        const fifth = await createIn('FIVE', order - 1)
        const longBehind = await createIn('TWO', order - 3)

        expect(await bump()).toEqual({ bumped: 3, deactivated: 3 })

        expect(await classesOf(first)).toEqual([['ONE', order - 1, 'inactive'], ['TWO', order, 'active']])
        expect(await classesOf(fifth)).toEqual([['FIVE', order - 1, 'inactive'], ['GRADUATED', order, 'active']])
        expect(await classesOf(longBehind)).toEqual([['TWO', order - 3, 'inactive'], ['THREE', order, 'active']])
        expect(await bump()).toEqual({ bumped: 0, deactivated: 0 })
    })

    test('leaves the graduated, those who have left their class and those of the current order as they are', async () => {
        const graduated = await createIn('GRADUATED', order - 1)
        const left = await createIn('THREE', order - 1, { active: false })
        const current = await createIn('ONE', order)

        expect(await bump()).toEqual({ bumped: 0, deactivated: 0 })

        expect(await classesOf(graduated)).toEqual([['GRADUATED', order - 1, 'active']])
        expect(await classesOf(left)).toEqual([['THREE', order - 1, 'inactive']])
        expect(await classesOf(current)).toEqual([['ONE', order, 'active']])
    })

    test('gives no second class of the current order to one who is placed in it', async () => {
        const placed = await createIn('ONE', order - 1)
        await placeIn(placed, 'FOUR', order)

        expect(await bump()).toEqual({ bumped: 0, deactivated: 1 })

        expect(await classesOf(placed)).toEqual([['ONE', order - 1, 'inactive'], ['FOUR', order, 'active']])
    })

    test('carries over title and admin, and marks the sessions of those it moves as stale and no others', async () => {
        const moved = await createIn('TWO', order - 1, { admin: true, title: 'Klassetillitsvalgt' })
        const graduated = await createIn('GRADUATED', order - 1)
        const [ofMoved, ofGraduated] = [
            await sessionTokenOf(moved, 'credentials'),
            await sessionTokenOf(graduated, 'credentials'),
        ]

        await bump()

        expect(await prisma.membership.findFirstOrThrow({ where: { userId: moved, groupId: groupIdOf.THREE } }))
            .toMatchObject({ admin: true, title: 'Klassetillitsvalgt' })
        expect(await revisionOf(ofMoved.sid)).toBeGreaterThan(ofMoved.contentRevision)
        expect(await revisionOf(ofGraduated.sid)).toBe(ofGraduated.contentRevision)
    })

    test('run twice at once moves everyone one class', async () => {
        const userId = await createIn('ONE', order - 1)

        const bumps = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT 1 FROM "Membership" WHERE "userId" = ${userId} FOR UPDATE`
            const both = Promise.all([bump(), bump()])
            await queriesWaitForALock(2)
            return { both }
        })

        expect((await bumps.both).map(({ deactivated }) => deactivated).sort()).toEqual([0, 1])
        expect(await classesOf(userId)).toEqual([['ONE', order - 1, 'inactive'], ['TWO', order, 'active']])
    })
})

describe('changing the class of a user', () => {
    test('replaces the class of the same order, and leaves those of others as history', async () => {
        const userId = await createIn('ONE', order - 1)

        await change(userId, 'TWO')
        await change(userId, 'FOUR')

        expect(await classesOf(userId)).toEqual([['ONE', order - 1, 'inactive'], ['FOUR', order, 'active']])
    })

    test('to the same class twice at once goes through both times, and gives one membership', async () => {
        const userId = await createUser()

        const changes = await prisma.$transaction(async tx => {
            await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId} FOR UPDATE`
            const both = Promise.all([change(userId, 'TWO'), change(userId, 'TWO')])
            await queriesWaitForALock(2)
            return { both }
        })

        expect(await changes.both).toHaveLength(2)
        expect(await classesOf(userId)).toEqual([['TWO', order, 'active']])
    })

    test('marks the sessions of the user as stale, and no others', async () => {
        const [userId, other] = [await createIn('ONE', order), await createIn('ONE', order)]
        const [ofUser, ofOther] = [
            await sessionTokenOf(userId, 'credentials'),
            await sessionTokenOf(other, 'credentials'),
        ]

        await change(userId, 'TWO')

        expect(await revisionOf(ofUser.sid)).toBeGreaterThan(ofUser.contentRevision)
        expect(await revisionOf(ofOther.sid)).toBe(ofOther.contentRevision)
    })

    test('of an earlier order leaves the later class the active one', async () => {
        const userId = await createIn('THREE', order)

        expect(await change(userId, 'ONE', order - 2)).toMatchObject({ order: order - 2, active: false })

        expect(await classesOf(userId)).toEqual([['ONE', order - 2, 'inactive'], ['THREE', order, 'active']])
    })

    test('leaves the other groups of the user, and the classes of other users, as they are', async () => {
        const [userId, other] = [await createUser(), await createIn('ONE', order)]
        const others = () => prisma.membership.findMany({
            where: { OR: [{ userId: other }, { userId, group: { groupType: { not: 'CLASS' } } }] },
            orderBy: [{ userId: 'asc' }, { groupId: 'asc' }],
        })
        const before = await others()
        expect(before).toHaveLength(3)

        await change(userId, 'TWO')

        expect(await others()).toEqual(before)
    })
})

test('the class of a user who holds several active ones is that of the newest order', async () => {
    const userId = await createIn('ONE', order - 1)
    await placeIn(userId, 'TWO', order)
    await placeIn(userId, 'THREE', order - 2)

    expect(await classOperations.readClassOfUser.internalCall({ params: { userId } })).toEqual({ level: 'TWO', order })
    expect(await classOperations.readClassOfUser.internalCall({ params: { userId: await createUser() } })).toBeNull()
})
