import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { datesMessage } from '@/services/cabin/booking/schemas'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'

const midnightUtc = (day: string) => new Date(`${day}T00:00:00Z`)

const aroundMidnightInOslo = [
    { now: '2026-02-10T22:30:00Z', yesterday: '2026-02-09', today: '2026-02-10', at: '23:30 in the winter' },
    { now: '2026-02-10T23:30:00Z', yesterday: '2026-02-10', today: '2026-02-11', at: '00:30 in the winter' },
    { now: '2026-02-11T00:30:00Z', yesterday: '2026-02-10', today: '2026-02-11', at: '01:30 in the winter' },
    { now: '2026-07-14T21:30:00Z', yesterday: '2026-07-13', today: '2026-07-14', at: '23:30 in the summer' },
    { now: '2026-07-14T22:30:00Z', yesterday: '2026-07-14', today: '2026-07-15', at: '00:30 in the summer' },
    { now: '2026-07-14T23:30:00Z', yesterday: '2026-07-14', today: '2026-07-15', at: '01:30 in the summer' },
    { now: '2026-07-15T00:30:00Z', yesterday: '2026-07-14', today: '2026-07-15', at: '02:30 in the summer' },
]

/** The tests of the first day a stay may start on, for a file to run in the zone of its host. */
export function describeCabinBookingFromToday() {
    let bedProductId: number

    beforeAll(async () => {
        await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Hyttekonto', special: 'CABIN' } })
        await prisma.releasePeriod.create({
            data: { releaseTime: midnightUtc('2026-01-01'), releaseUntil: midnightUtc('2026-12-01') },
        })
        const { id: pricePeriodId } = await prisma.pricePeriod.create({ data: { validFrom: midnightUtc('2026-01-01') } })
        const bed = await prisma.cabinProduct.create({
            data: {
                name: 'Seng',
                type: 'BED',
                amount: 1,
                CabinProductPrice: { create: { description: '', price: 100_00, memberShare: 0, pricePeriodId } },
            },
        })
        bedProductId = bed.id
    })

    afterEach(async () => {
        jest.useRealTimers()
        await prisma.bookingProduct.deleteMany()
        await prisma.booking.deleteMany()
    })

    describe(`the server's first day of a stay, run in ${Intl.DateTimeFormat().resolvedOptions().timeZone}`, () => {
        test.each(aroundMidnightInOslo)('at $at in Oslo is $today and not $yesterday', async ({
            now, yesterday, today,
        }) => {
            // The database is waited for by what is not faked here.
            jest.useFakeTimers({ now: new Date(now), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })

            await expect(reserveBed(yesterday)).rejects.toMatchObject({
                errorCode: 'BAD DATA',
                parseError: { error: { issues: [{ message: datesMessage }] } },
            })
            await reserveBed(today)

            expect(await prisma.booking.findMany({ select: { start: true } })).toEqual([{ start: midnightUtc(today) }])
        })
    })

    function reserveBed(start: string) {
        return cabinBookingOperations.createBedBookingNoUser({
            params: { bookingProducts: [{ cabinProductId: bedProductId, quantity: 1 }] },
            data: {
                start: midnightUtc(start),
                end: new Date(midnightUtc(start).getTime() + 2 * 24 * 60 * 60 * 1000),
                acceptedTerms: true,
                firstname: 'Gjest',
                lastname: 'Gjestesen',
                email: 'gjest@example.com',
                mobile: '12345678',
            },
            session: Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user: null }),
        })
    }
}
