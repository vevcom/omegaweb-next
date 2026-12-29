import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { lockerOperations } from '@/services/lockers/operations'
import { lockerLocationOperations } from '@/services/lockers/locations/operations'
import { lockerReservationOperations } from '@/services/lockers/reservations/operations'
import { userOperations } from '@/services/users/operations'
import { queriesWaitForALock, settled } from 'tests/eventLock'
import { expectNotFound } from 'tests/expectNotFound'
import { testSession } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { MembershipFiltered } from '@/services/groups/types'
import type { UserFiltered } from '@/services/users/types'
import type { AnySession } from '@/auth/session/Session'

const DAY = 24 * 60 * 60 * 1000
const BUILDING = 'Testblokka'
const FLOOR = 1

/** Locker numbers well above the ones the dev seeding creates. */
let nextLockerId = 900000
let currentOrder: number
let groupId: number

async function createTestUser(username: string) {
    return userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
            emailVerified: new Date().toISOString(),
        },
    })
}

function sessionOf(user: UserFiltered | null, memberships: Omit<MembershipFiltered, 'order'>[] = []) {
    return testSession({
        user,
        permissions: ['LOCKER_USE'],
        memberships: memberships.map(membership => ({ ...membership, order: currentOrder })),
    })
}

async function createLocker() {
    const locker = await lockerOperations.create.internalCall({
        data: { building: BUILDING, floor: FLOOR, id: ++nextLockerId },
    })
    return locker.id
}

const reserve = (
    user: UserFiltered,
    lockerId: number,
    { endDate, groupId: reservingGroupId = null, session = sessionOf(user) }: {
        endDate?: Date,
        groupId?: number | null,
        session?: AnySession,
    } = {},
) => lockerReservationOperations.create({
    params: { lockerId, userId: user.id },
    data: { groupId: reservingGroupId, endDate },
    session,
})

const readPage = (afterId: number, pageSize: number) => lockerOperations.readPage.internalCall({
    params: { paging: { page: { page: 1, pageSize, cursor: { id: afterId } }, details: undefined } },
})

const countActiveReservations = (lockerId: number) => prisma.lockerReservation.count({
    where: { lockerId, active: true },
})

beforeAll(async () => {
    currentOrder = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order: currentOrder,
            manualGroup: { create: { name: 'locker-group', shortName: 'locker-group' } },
        },
    })
    groupId = group.id
    await lockerLocationOperations.create.internalCall({ data: { building: BUILDING, floor: FLOOR } })
})

describe('reserving a locker', () => {
    test('a locker whose reservation has expired can be reserved again', async () => {
        const lockerId = await createLocker()
        const formerHolder = await createTestUser('lockerformerholder')
        const user = await createTestUser('lockernextholder')

        await reserve(formerHolder, lockerId, { endDate: new Date(Date.now() - DAY) })
        const reservation = await reserve(user, lockerId, { endDate: new Date(Date.now() + DAY) })

        expect(reservation.userId).toBe(user.id)
        expect(await countActiveReservations(lockerId)).toBe(1)
        expect(await prisma.lockerReservation.count({ where: { lockerId } })).toBe(2)
    })

    test('reading a locker deactivates its expired reservation', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockerexpiredread')

        await reserve(user, lockerId, { endDate: new Date(Date.now() - DAY) })
        const locker = await lockerOperations.read({ params: { id: lockerId }, session: sessionOf(user) })

        expect(locker.LockerReservation).toHaveLength(0)
        expect(await countActiveReservations(lockerId)).toBe(0)
    })

    test('a locker with an active reservation is refused', async () => {
        const lockerId = await createLocker()
        const holder = await createTestUser('lockerholder')
        const user = await createTestUser('lockerlatecomer')

        await reserve(holder, lockerId)

        await expect(reserve(user, lockerId)).rejects.toThrow(new Smorekopp('DUPLICATE'))
        expect(await countActiveReservations(lockerId)).toBe(1)
    })

    test('the database holds one active reservation per locker', async () => {
        const lockerId = await createLocker()
        const holder = await createTestUser('lockerdbholder')
        const user = await createTestUser('lockerdblatecomer')

        await reserve(holder, lockerId)

        await expect(prisma.lockerReservation.create({ data: { lockerId, userId: user.id } })).rejects.toThrow()
        await prisma.lockerReservation.create({ data: { lockerId, userId: user.id, active: false } })
        expect(await countActiveReservations(lockerId)).toBe(1)
    })

    test('of two reservations at once one gets the locker, and the other is refused', async () => {
        const lockerId = await createLocker()
        const users = [await createTestUser('lockerracefirst'), await createTestUser('lockerracesecond')]

        const { both } = await prisma.$transaction(async tx => {
            // Holds back the writes alone, so both have found the locker free by then.
            await tx.$queryRaw`SELECT id FROM "Locker" WHERE id = ${lockerId} FOR UPDATE`
            const started = users.map(user => settled(reserve(user, lockerId)))
            await queriesWaitForALock(2)
            return { both: started }
        }, { timeout: 20_000 })
        const results = await Promise.all(both)

        expect(results.filter(({ ok }) => ok)).toHaveLength(1)
        expect(results).toContainEqual({ ok: false, error: new Smorekopp('DUPLICATE') })
        expect(await countActiveReservations(lockerId)).toBe(1)
    })

    test('users reserve for themselves only', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockerforother')
        const other = await createTestUser('lockerother')

        await expect(reserve(other, lockerId, { session: sessionOf(user) })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        expect(await countActiveReservations(lockerId)).toBe(0)
    })

    test('reserving on behalf of a group takes an active membership of it', async () => {
        const lockerId = await createLocker()
        const member = await createTestUser('lockergroupmember')
        const formerMember = await createTestUser('lockerformermember')

        await expect(reserve(formerMember, lockerId, {
            groupId,
            session: sessionOf(formerMember, [{ groupId, active: false, admin: false }]),
        })).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))

        const reservation = await reserve(member, lockerId, {
            groupId,
            session: sessionOf(member, [{ groupId, active: true, admin: false }]),
        })
        expect(reservation.groupId).toBe(groupId)
    })

    test('a reservation with the box for no end date ticked stores no end date', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockerindefinitecreate')

        const reservation = await lockerReservationOperations.create({
            params: { lockerId, userId: user.id },
            data: { groupId: null, indefiniteDate: true, endDate: new Date(Date.now() + DAY) },
            session: sessionOf(user),
        })

        expect(reservation.endDate).toBeNull()
    })
})

describe('a session without a user', () => {
    test('cannot reserve a locker', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockernouserreserve')

        await expect(reserve(user, lockerId, { session: sessionOf(null) }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await countActiveReservations(lockerId)).toBe(0)
    })

    test('cannot update a reservation', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockernouserupdate')
        const reservation = await reserve(user, lockerId)

        await expect(lockerReservationOperations.update({
            params: { id: reservation.id },
            data: { groupId: null, endDate: new Date(Date.now() + DAY) },
            session: sessionOf(null),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect((await prisma.lockerReservation.findUniqueOrThrow({ where: { id: reservation.id } })).endDate).toBeNull()
    })
})

describe('updating a reservation', () => {
    test('only the user holding it updates it', async () => {
        const lockerId = await createLocker()
        const holder = await createTestUser('lockerupdateholder')
        const other = await createTestUser('lockerupdateother')
        const reservation = await reserve(holder, lockerId)
        const endDate = new Date(Date.now() + DAY)
        const update = (session: AnySession) => lockerReservationOperations.update({
            params: { id: reservation.id },
            data: { groupId: null, endDate },
            session,
        })

        await expect(update(sessionOf(other))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        const updated = await update(sessionOf(holder))
        expect(updated.endDate?.getTime()).toBe(endDate.getTime())
    })

    test('an update with the box for no end date ticked stores no end date', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockerindefiniteupdate')
        const reservation = await reserve(user, lockerId, { endDate: new Date(Date.now() + DAY) })

        const updated = await lockerReservationOperations.update({
            params: { id: reservation.id },
            data: { groupId: null, indefiniteDate: true, endDate: new Date(Date.now() + 2 * DAY) },
            session: sessionOf(user),
        })

        expect(updated.endDate).toBeNull()
    })

    test('one that has ended is refused, and stays as it was', async () => {
        const user = await createTestUser('lockerupdateended')
        const { id } = await reserve(user, await createLocker())
        await lockerReservationOperations.deactivate({ params: { id }, session: sessionOf(user) })
        const read = () => lockerReservationOperations.read({ params: { id }, session: sessionOf(user) })
        const ended = await read()

        await expect(lockerReservationOperations.update({
            params: { id },
            data: { groupId: null, indefiniteDate: true },
            session: sessionOf(user),
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await read()).toEqual(ended)
    })
})

describe('ending a reservation', () => {
    test('ends it now, but keeps an end date that has passed', async () => {
        const user = await createTestUser('lockerend')
        const endDate = new Date(Date.now() - DAY)
        const indefinite = await reserve(user, await createLocker())
        const running = await reserve(user, await createLocker(), { endDate: new Date(Date.now() + DAY) })
        const expired = await reserve(user, await createLocker(), { endDate })
        const start = Date.now()

        for (const { id } of [indefinite, running, expired]) {
            await lockerReservationOperations.deactivate({ params: { id }, session: sessionOf(user) })
        }

        for (const { id } of [indefinite, running]) {
            const ended = await prisma.lockerReservation.findUniqueOrThrow({ where: { id } })
            expect(ended.active).toBe(false)
            expect(ended.endDate?.getTime()).toBeGreaterThanOrEqual(start)
            expect(ended.endDate?.getTime()).toBeLessThanOrEqual(Date.now())
        }
        await expect(prisma.lockerReservation.findUniqueOrThrow({ where: { id: expired.id } }))
            .resolves.toMatchObject({ active: false, endDate })
    })
})

describe('reading lockers', () => {
    test('gives the active reservation alone, with its user and the name of its group', async () => {
        const lockerId = await createLocker()
        const user = await createTestUser('lockerread')
        await reserve(user, lockerId, { endDate: new Date(Date.now() - DAY) })
        const { id } = await reserve(user, lockerId, {
            groupId,
            session: sessionOf(user, [{ groupId, active: true, admin: false }]),
        })

        const locker = await lockerOperations.read({ params: { id: lockerId }, session: sessionOf(user) })

        expect(locker).toMatchObject({
            id: lockerId,
            building: BUILDING,
            floor: FLOOR,
            LockerReservation: [{
                id,
                endDate: null,
                group: { id: groupId, groupType: 'MANUAL_GROUP', manualGroup: { name: 'locker-group' }, committee: null },
                user: { id: user.id, firstname: 'Test', lastname: 'Testesen' },
            }],
        })
    })

    test('a page deactivates the expired reservations of every locker, also of those not on it', async () => {
        const user = await createTestUser('lockerexpiredpage')
        const [first, other, running] = [await createLocker(), await createLocker(), await createLocker()]
        await reserve(user, first, { endDate: new Date(Date.now() - DAY) })
        await reserve(user, other, { endDate: new Date(Date.now() - DAY) })
        await reserve(user, running, { endDate: new Date(Date.now() + DAY) })

        expect(await readPage(first - 1, 1)).toMatchObject([{ id: first, LockerReservation: [] }])

        expect(await countActiveReservations(other)).toBe(0)
        expect(await countActiveReservations(running)).toBe(1)
    })

    test('the second page goes on after the last locker of the first, also when that one is deleted', async () => {
        const lockerIds = [await createLocker(), await createLocker(), await createLocker(), await createLocker()]

        const first = await readPage(lockerIds[0] - 1, 2)
        await lockerOperations.destroy.internalCall({ params: { id: first[1].id } })
        const second = await readPage(first[1].id, 2)

        expect([...first, ...second].map(({ id }) => id)).toEqual(lockerIds)
    })
})

describe('changing lockers', () => {
    const admin = testSession({ permissions: ['LOCKER_ADMIN'] })

    test('a locker is deleted with its ended reservations, but not while it is reserved', async () => {
        const params = { id: await createLocker() }
        const other = await createLocker()
        const user = await createTestUser('lockerdestroy')
        const inThePast = { endDate: new Date(Date.now() - DAY) }
        await reserve(user, params.id, inThePast)
        await reserve(user, other, inThePast)
        await reserve(user, other)
        const { id } = await reserve(user, params.id)
        const countReservations = (lockerId: number) => prisma.lockerReservation.count({ where: { lockerId } })

        await expect(lockerOperations.destroy({ params, session: admin }))
            .rejects.toThrow(new Smorekopp('UNPERMITTED CASCADE'))
        expect(await countReservations(params.id)).toBe(2)

        await lockerReservationOperations.deactivate({ params: { id }, session: admin })
        await lockerOperations.destroy({ params, session: admin })
        expect(await prisma.locker.count({ where: params })).toBe(0)
        expect(await countReservations(params.id)).toBe(0)
        expect(await countReservations(other)).toBe(2)
    })

    test('a locker is moved to a location that exists, and to no other', async () => {
        const params = { id: await createLocker() }
        await lockerLocationOperations.create.internalCall({ data: { building: BUILDING, floor: 2 } })
        const moveTo = (floor: number) => lockerOperations.update({
            params,
            data: { building: BUILDING, floor },
            session: admin,
        })

        await expect(moveTo(2)).resolves.toMatchObject({ ...params, building: BUILDING, floor: 2 })
        await expect(moveTo(3)).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    })

    test('a locker or a reservation that does not exist is not found', async () => {
        const params = { id: -1 }
        await expectNotFound(
            () => lockerOperations.read.internalCall({ params }),
            () => lockerOperations.update({ params, data: { building: BUILDING, floor: FLOOR }, session: admin }),
            () => lockerOperations.destroy({ params, session: admin }),
            () => lockerReservationOperations.update({ params, data: { groupId: null }, session: admin }),
            () => lockerReservationOperations.deactivate({ params, session: admin }),
        )
    })
})
