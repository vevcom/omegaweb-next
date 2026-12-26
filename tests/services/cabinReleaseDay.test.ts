import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'
import { beforeEach, describe, expect, test } from '@jest/globals'
import type { PricePeriod } from '@/prisma-generated-pn-types'

const cabinAdmin = Session.fromJsObject({ memberships: [], permissions: ['CABIN_ADMIN'], user: null })
const cabinUser = Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user: null })

const refused = new Smorekopp('BAD PARAMETERS')
const newPrice = { description: 'Ny', price: 250, cronInterval: '* * *', memberShare: 0 }

let releaseDay: Date
let bedId: number
let onTheDay: PricePeriod
let dayBefore: PricePeriod

const daysAfterRelease = (days: number) => new Date(releaseDay.getTime() + days * 24 * 60 * 60 * 1000)

beforeEach(async () => {
    const release = await cabinReleasePeriodOperations.getCurrentReleasePeriod({ session: cabinAdmin })
    if (!release) throw new Error('The seed has a release.')
    releaseDay = release.releaseUntil
    bedId = (await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'BED' } })).id

    await prisma.pricePeriod.deleteMany({ where: { validFrom: { gte: daysAfterRelease(-1) } } })
    dayBefore = await prisma.pricePeriod.create({ data: { validFrom: daysAfterRelease(-1) } })
    onTheDay = await prisma.pricePeriod.create({ data: { validFrom: releaseDay } })
})

describe('a price period that starts on the day a release ends', () => {
    test('has no night that can be booked, and the period of the day before has', async () => {
        await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Hyttekonto', special: 'CABIN' } })
        await Promise.all([dayBefore, onTheDay].map((period, index) => prisma.cabinProductPrice.create({
            data: { ...newPrice, price: index + 1, cabinProductId: bedId, pricePeriodId: period.id },
        })))
        const reserveUntil = (end: Date) => cabinBookingOperations.createBedBookingNoUser({
            params: { bookingProducts: [{ cabinProductId: bedId, quantity: 1 }] },
            data: {
                start: daysAfterRelease(-1),
                end,
                acceptedTerms: true,
                firstname: 'Gjest',
                lastname: 'Gjestesen',
                email: 'release-day@example.com',
                mobile: '12345678',
            },
            session: cabinUser,
        })

        await expect(reserveUntil(daysAfterRelease(1))).rejects.toThrow(refused)
        expect((await reserveUntil(releaseDay)).totalPrice).toBe(1)
    })

    test('is read as not released, and the period of the day before as released', async () => {
        const unreleased = await cabinPricePeriodOperations.readUnreleasedPeriods({ session: cabinAdmin })
        const shownToBookers = await cabinPricePeriodOperations.readPublicPeriods({ session: cabinUser })

        expect(unreleased).toEqual([onTheDay])
        expect(shownToBookers).toContainEqual(dayBefore)
        expect(shownToBookers).not.toContainEqual(onTheDay)
    })

    test('has a price made', async () => {
        const createPrice = (period: PricePeriod) => cabinProductOperations.createPrice({
            params: { cabinProductId: bedId },
            data: { ...newPrice, pricePeriodId: period.id },
            session: cabinAdmin,
        })

        expect(await createPrice(onTheDay)).toMatchObject({ pricePeriodId: onTheDay.id })
        await expect(createPrice(dayBefore)).rejects.toThrow(refused)
    })

    test('has a price corrected', async () => {
        const updatePrice = async (period: PricePeriod) => cabinProductOperations.updatePrice({
            params: { cabinProductPriceId: await priceIn(period) },
            data: { ...newPrice, price: 300 },
            session: cabinAdmin,
        })

        expect(await updatePrice(onTheDay)).toMatchObject({ price: 300_00 })
        await expect(updatePrice(dayBefore)).rejects.toThrow(refused)
    })

    test('has a price deleted', async () => {
        const destroyPrice = async (period: PricePeriod) => cabinProductOperations.destroyPrice({
            params: { cabinProductPriceId: await priceIn(period) },
            session: cabinAdmin,
        })

        await destroyPrice(onTheDay)
        expect(await prisma.cabinProductPrice.count({ where: { pricePeriodId: onTheDay.id } })).toBe(0)
        await expect(destroyPrice(dayBefore)).rejects.toThrow(refused)
    })

    test('is moved to another day', async () => {
        expect(await movePeriod(onTheDay, daysAfterRelease(1))).toMatchObject({ validFrom: daysAfterRelease(1) })
        await expect(movePeriod(dayBefore, releaseDay)).rejects.toThrow(refused)
    })

    test('is what a later period is moved to', async () => {
        const later = await prisma.pricePeriod.update({
            where: { id: onTheDay.id },
            data: { validFrom: daysAfterRelease(2) },
        })
        await prisma.pricePeriod.delete({ where: { id: dayBefore.id } })

        await expect(movePeriod(later, daysAfterRelease(-1))).rejects.toThrow(new Smorekopp('BAD DATA'))
        expect(await movePeriod(later, releaseDay)).toEqual(onTheDay)
    })

    test('is deleted', async () => {
        const destroyPeriod = (period: PricePeriod) => cabinPricePeriodOperations.destroy({
            params: { id: period.id },
            session: cabinAdmin,
        })

        expect(await destroyPeriod(onTheDay)).toEqual(onTheDay)
        await expect(destroyPeriod(dayBefore)).rejects.toThrow(refused)
    })

    test('is made', async () => {
        await prisma.pricePeriod.deleteMany({ where: { id: { in: [dayBefore.id, onTheDay.id] } } })
        const createPeriod = (validFrom: Date) => cabinPricePeriodOperations.create({
            data: { validFrom, copyPreviousPrices: false },
            session: cabinAdmin,
        })

        await expect(createPeriod(daysAfterRelease(-1))).rejects.toThrow(new Smorekopp('BAD DATA'))
        expect(await createPeriod(releaseDay)).toMatchObject({ validFrom: releaseDay })
    })
})

function movePeriod(period: PricePeriod, validFrom: Date) {
    return cabinPricePeriodOperations.update({ params: { id: period.id }, data: { validFrom }, session: cabinAdmin })
}

async function priceIn(period: PricePeriod) {
    const { id } = await prisma.cabinProductPrice.create({
        data: { ...newPrice, cabinProductId: bedId, pricePeriodId: period.id },
    })
    return id
}
