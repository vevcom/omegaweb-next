import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { companySessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { maxCabinBookingNights, maxUnpaidReservationsPerBooker } from '@/services/cabin/booking/constants'
import { userPrivateSelection } from '@/services/users/constants'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { UserFiltered } from '@/services/users/types'

const day = 24 * 60 * 60 * 1000
/** Midnight UTC the given number of days from now - the calendar works in whole dates. */
const date = (daysFromNow: number) => new Date(new Date(Date.now() + daysFromNow * day).toISOString().slice(0, 10))

let user: UserFiltered
let cabinProductId: number

const guestSession = Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user: null })

const reserveAsUser = (start: number, end: number) => cabinBookingOperations.createCabinBookingUserAttached({
    params: { userId: user.id, bookingProducts: [{ cabinProductId, quantity: 1 }] },
    data: { start: date(start), end: date(end), acceptedTerms: true, numberOfMembers: 2, numberOfNonMembers: 0 },
    session: Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user }),
})

const reserveAsGuest = (email: string, start: number, end: number, quantity = 1) =>
    cabinBookingOperations.createCabinBookingNoUser({
        params: { bookingProducts: [{ cabinProductId, quantity }] },
        data: {
            start: date(start),
            end: date(end),
            acceptedTerms: true,
            firstname: 'Gjest',
            lastname: 'Gjestesen',
            email,
            mobile: '12345678',
        },
        session: guestSession,
    })

beforeAll(async () => {
    user = await prisma.user.create({
        data: {
            username: 'cabin-booking-test',
            email: 'cabin-booking-test@omega.ntnu.no',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    cabinProductId = (await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'CABIN' }, select: { id: true } })).id
    // Reserving is refused until the cabin has an account to pay the bookings into.
    await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Hyttekonto', special: 'CABIN' } })
})

describe('reserving the cabin', () => {
    test('two bookers of the same nights cannot both reserve them', async () => {
        const outcomes = await Promise.allSettled([reserveAsUser(2, 4), reserveAsGuest('race@example.com', 2, 4)])
        const fulfilled = outcomes.filter(outcome => outcome.status === 'fulfilled')
        const rejected = outcomes.filter(outcome => outcome.status === 'rejected')
        expect(fulfilled).toHaveLength(1)
        expect(rejected).toHaveLength(1)
        expect(rejected[0].status === 'rejected' && rejected[0].reason).toBeInstanceOf(Smorekopp)
    })

    test('the availability shows bookings that follow each other as one span', async () => {
        await reserveAsGuest('first@example.com', 6, 8)
        await reserveAsGuest('second@example.com', 8, 10)

        const spans = await cabinBookingOperations.readAvailability({ session: guestSession })
        expect(spans.some(span => span.start.getTime() === date(6).getTime() && span.end.getTime() === date(10).getTime()))
            .toBe(true)
        expect(spans.some(span => span.start.getTime() === date(8).getTime())).toBe(false)
    })

    test('a booker may only hold so many reservations unpaid', async () => {
        const email = 'hoarder@example.com'
        await Promise.all(Array.from({ length: maxUnpaidReservationsPerBooker }).map((_, index) =>
            reserveAsGuest(email, 12 + 2 * index, 13 + 2 * index)
        ))
        await expect(reserveAsGuest(email, 30, 31)).rejects.toThrow(Smorekopp)
    })

    test('the number of members and non-members must be whole numbers', async () => {
        await expect(cabinBookingOperations.createCabinBookingUserAttached({
            params: { userId: user.id, bookingProducts: [{ cabinProductId, quantity: 1 }] },
            data: { start: date(36), end: date(37), acceptedTerms: true, numberOfMembers: 0.5, numberOfNonMembers: 1 },
            session: Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user }),
        })).rejects.toThrow(Smorekopp)
    })

    test('a stay is capped, and a cabin booking is exactly one cabin', async () => {
        await expect(reserveAsGuest('long@example.com', 32, 33 + maxCabinBookingNights)).rejects.toThrow(Smorekopp)
        await expect(reserveAsGuest('double@example.com', 34, 35, 2)).rejects.toThrow(Smorekopp)
    })
})

describe('the price of a reservation', () => {
    test('is that of the period the night falls in, also when an earlier period was written after it', async () => {
        const { id: bedProductId } = await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'BED' } })
        // Written in one statement, so the two are stored side by side and read back in the order written.
        await prisma.pricePeriod.createMany({ data: [{ validFrom: date(44) }, { validFrom: date(40) }] })
        const [later, earlier] = await prisma.pricePeriod.findMany({
            where: { validFrom: { in: [date(44), date(40)] } },
            orderBy: { validFrom: 'desc' },
        })
        const price = 200_00
        await prisma.cabinProductPrice.createMany({
            data: [
                { description: '', price, memberShare: 0, cabinProductId: bedProductId, pricePeriodId: later.id },
                { description: '', price: 100_00, memberShare: 0, cabinProductId: bedProductId, pricePeriodId: earlier.id },
            ],
        })

        const { totalPrice } = await cabinBookingOperations.createBedBookingNoUser({
            params: { bookingProducts: [{ cabinProductId: bedProductId, quantity: 1 }] },
            data: {
                start: date(45),
                end: date(46),
                acceptedTerms: true,
                firstname: 'Gjest',
                lastname: 'Gjestesen',
                email: 'price@example.com',
                mobile: '12345678',
            },
            session: guestSession,
        })

        expect(totalPrice).toBe(price)
    })
})

describe('who may reserve', () => {
    const signInMessage = 'Du må være innlogget for å få tilgang'
    const otherUserMessage = 'Du har ikke tilgang til denne ressursen'
    const cabinUseMessage = 'Du trenger tillatelse \'CABIN_USE\' for å få tilgang'
    const span = { start: date(60), end: date(61), acceptedTerms: true }
    const guest = { firstname: 'Gjest', lastname: 'Gjestesen', email: 'who@example.com', mobile: '12345678' }
    let bedProductId: number

    beforeAll(async () => {
        bedProductId = (await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'BED' }, select: { id: true } })).id
    })

    const reserveForUser = (session: AnySession, userId: number) => Promise.allSettled([
        cabinBookingOperations.createCabinBookingUserAttached({
            params: { userId, bookingProducts: [{ cabinProductId, quantity: 1 }] },
            data: { ...span, numberOfMembers: 1, numberOfNonMembers: 0 },
            session,
        }),
        cabinBookingOperations.createBedBookingUserAttached({
            params: { userId, bookingProducts: [{ cabinProductId: bedProductId, quantity: 1 }] },
            data: { ...span, numberOfMembers: 1, numberOfNonMembers: 0 },
            session,
        }),
    ])

    const reserveAsAGuest = (session: AnySession) => Promise.allSettled([
        cabinBookingOperations.createCabinBookingNoUser({
            params: { bookingProducts: [{ cabinProductId, quantity: 1 }] },
            data: { ...span, ...guest },
            session,
        }),
        cabinBookingOperations.createBedBookingNoUser({
            params: { bookingProducts: [{ cabinProductId: bedProductId, quantity: 1 }] },
            data: { ...span, ...guest },
            session,
        }),
    ])

    async function expectRefused(outcomes: PromiseSettledResult<unknown>[], errorCode: string, message: string) {
        expect(outcomes.map((outcome): unknown => outcome.status === 'rejected' && outcome.reason)).toEqual([
            expect.objectContaining({ errorCode, errors: [{ message }] }),
            expect.objectContaining({ errorCode, errors: [{ message }] }),
        ])
        expect(await prisma.booking.count({ where: { start: span.start } })).toBe(0)
    }

    test('a visitor without CABIN_USE may not', async () => {
        const visitor = Session.empty()
        await expectRefused(await reserveForUser(visitor, user.id), 'UNAUTHENTICATED', signInMessage)
        await expectRefused(await reserveAsAGuest(visitor), 'UNAUTHENTICATED', cabinUseMessage)
    })

    test('a user may not reserve for another user', async () => {
        const other = await prisma.user.create({
            data: {
                username: 'cabin-booking-other',
                email: 'cabin-booking-other@omega.ntnu.no',
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
            select: userPrivateSelection,
        })
        const session = Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user: other })
        await expectRefused(await reserveForUser(session, user.id), 'UNAUTHORIZED', otherUserMessage)
    })

    test('a user without CABIN_USE may not reserve for themself', async () => {
        const session = Session.fromJsObject({ memberships: [], permissions: [], user })
        await expectRefused(await reserveForUser(session, user.id), 'UNAUTHORIZED', cabinUseMessage)
    })

    test('a company user may not reserve for a user, nor as a guest without CABIN_USE', async () => {
        await prisma.defaultPermission.deleteMany({ where: { permission: 'CABIN_USE' } })
        const company = await prisma.company.create({ data: { name: 'Hyttetest AS', description: '' } })
        const companyUser = await prisma.companyUser.create({
            data: {
                companyId: company.id,
                email: 'hytte-bedrift@example.com',
                firstname: 'Kari',
                lastname: 'Nordmann',
                credentials: { create: { passwordHash: 'not a hash anyone can match' } },
            },
        })
        const session = Session.fromToken(await companySessionTokenOf(companyUser.id))
        await expectRefused(await reserveForUser(session, user.id), 'UNAUTHORIZED', signInMessage)
        await expectRefused(await reserveAsAGuest(session), 'UNAUTHORIZED', cabinUseMessage)
    })
})

describe('reserving beds', () => {
    let bed: { id: number, amount: number }

    beforeAll(async () => {
        bed = await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'BED' }, select: { id: true, amount: true } })
    })

    const reserveBeds = (email: string, start: number, end: number, quantity: number) =>
        cabinBookingOperations.createBedBookingNoUser({
            params: { bookingProducts: [{ cabinProductId: bed.id, quantity }] },
            data: {
                start: date(start),
                end: date(end),
                acceptedTerms: true,
                firstname: 'Gjest',
                lastname: 'Gjestesen',
                email,
                mobile: '12345678',
            },
            session: guestSession,
        })

    test('bed bookings share the nights until the beds run out', async () => {
        await reserveBeds('bed-one@example.com', 36, 38, 1)
        await expect(reserveBeds('bed-two@example.com', 37, 39, bed.amount - 1)).resolves.toBeDefined()
        await expect(reserveBeds('bed-three@example.com', 37, 38, 1)).rejects.toThrow(Smorekopp)
    })

    test('the whole cabin cannot be booked over booked beds', async () => {
        await expect(reserveAsGuest('cabin-over-beds@example.com', 36, 37)).rejects.toThrow(Smorekopp)
    })
})
