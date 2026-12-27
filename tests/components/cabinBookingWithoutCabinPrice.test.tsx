import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type BookAndPay from '@/app/(omegaweb)/cabin/book/BookAndPay'
import type CabinCalendar from '@/app/(omegaweb)/cabin/book/CabinCalendar'
import type StateWrapperComponent from '@/app/(omegaweb)/cabin/book/StateWrapper'
import type { ComponentProps } from 'react'

const day = 24 * 60 * 60 * 1000
/** Midnight UTC the given number of days from now, as the calendar works in whole dates. */
const date = (daysFromNow: number) => new Date(new Date(Date.now() + daysFromNow * day).toISOString().slice(0, 10))

const mockStay = { start: date(3), end: date(5) }
const mockSignedIn: { session: AnySession } = { session: testSession({}) }

// The calendar is a button that picks the stay, and the pop-up that takes the payment one that reserves. The page
// is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSignedIn.session }),
}))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedIn.session) },
}))
jest.mock('../../src/app/(omegaweb)/cabin/book/CabinCalendar', () => ({
    __esModule: true,
    default: ({ intervalChangeCallback }: ComponentProps<typeof CabinCalendar>) => (
        <button type="button" onClick={() => intervalChangeCallback?.(mockStay)}>Velg netter</button>
    ),
}))
jest.mock('../../src/app/(omegaweb)/cabin/book/BookAndPay', () => ({
    __esModule: true,
    default: ({ getReservation }: ComponentProps<typeof BookAndPay>) => (
        <button type="button" onClick={getReservation}>Betal og book</button>
    ),
}))
const loading = import('@/app/(omegaweb)/cabin/book/StateWrapper')
let StateWrapper: typeof StateWrapperComponent

let userId: number
let cabinProductId: number
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    StateWrapper = (await loading).default
    const user = await userOperations.create.internalCall({
        data: {
            email: 'cabin-without-price@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'cabin-without-price',
            emailVerified: new Date().toISOString(),
        },
    })
    userId = user.id
    mockSignedIn.session = testSession({ user, permissions: ['CABIN_USE'] })
    await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Hyttekonto', special: 'CABIN' } })
})

beforeEach(async () => {
    await prisma.bookingProduct.deleteMany()
    await prisma.booking.deleteMany()
    await prisma.cabinProductPrice.deleteMany({ where: { product: { type: 'CABIN' } } })
    await prisma.cabinProduct.deleteMany({ where: { type: 'CABIN' } })
    cabinProductId = (await prisma.cabinProduct.create({ data: { name: 'Hele hytta', type: 'CABIN', amount: 1 } })).id
})

afterEach(async () => {
    await page.unmount()
})

describe('the booking page, when the whole cabin', () => {
    test('is no product, says it has no price and books a bed', async () => {
        await prisma.cabinProduct.delete({ where: { id: cabinProductId } })

        await expectNoPriceFrom(mockStay.start)
        await expectBedBooked()
    })

    test('has no price at all, says what the server does and books a bed', async () => {
        await expectNoPriceFrom(mockStay.start)
        await expectServerToSayTheSame()
        await expectBedBooked()
    })

    test('has a price in a period not released alone, says what the server does and books a bed', async () => {
        const { releaseUntil } = await prisma.releasePeriod.findFirstOrThrow({ orderBy: { releaseUntil: 'desc' } })
        const unreleased = await prisma.pricePeriod.create({ data: { validFrom: releaseUntil } })
        await priceCabin(unreleased.id)

        await expectNoPriceFrom(mockStay.start)
        await expectServerToSayTheSame()
        await expectBedBooked()
    })

    test('has a price in a later released period alone, says what the server does and books a bed', async () => {
        const [, later] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        await priceCabin(later.id)

        await expectNoPriceFrom(mockStay.start)
        await expectServerToSayTheSame()
        await expectBedBooked()
    })

    test('has a price for some of the nights, says what the server does and books a bed', async () => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        await priceCabin(current.id, `* * ${mockStay.start.getUTCDay()}`)

        await expectNoPriceFrom(date(4))
        await expectServerToSayTheSame()
        await expectBedBooked()
    })

    test('has a price for the nights, books it', async () => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        await priceCabin(current.id)

        await openPage()
        await page.press('Velg netter')
        await page.press('Betal og book')

        expect(await bookedProducts()).toEqual([{ cabinProductId, quantity: 1 }])
    })
})

async function expectNoPriceFrom(night: Date) {
    await openPage()
    await page.press('Velg netter')

    expect(page.text()).toContain(`Det finnes ingen pris for ${night.toISOString().slice(0, 10)}.`)
    expect(page.text()).not.toContain('Betal og book')
}

/** The server refuses the whole cabin for the same nights with what the page shows. */
async function expectServerToSayTheSame() {
    const refusal: unknown = await cabinBookingOperations.createCabinBookingUserAttached({
        params: { userId, bookingProducts: [{ cabinProductId, quantity: 1 }] },
        data: { ...mockStay, acceptedTerms: true, numberOfMembers: 0, numberOfNonMembers: 0 },
        session: mockSignedIn.session,
    }).catch((error: unknown) => error)

    const [shown] = page.all('P').filter(paragraph => propsOf(paragraph).role === 'alert')
    expect(refusal).toMatchObject({ errorCode: 'BAD PARAMETERS', errors: [{ message: textOf(shown) }] })
}

async function expectBedBooked() {
    const bed = await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'BED' }, orderBy: { id: 'asc' } })
    await page.typeIn(inputWith('value', 'BED'), 'BED')
    await page.typeIn(inputWith('name', `product-${bed.id}`), '1')
    await page.press('Betal og book')

    expect(await bookedProducts()).toEqual([{ cabinProductId: bed.id, quantity: 1 }])
}

async function openPage() {
    const [cabinAvailability, pricePeriods, cabinProducts] = await Promise.all([
        cabinBookingOperations.readAvailability.internalCall({}),
        cabinPricePeriodOperations.readPublicPeriods.internalCall({}),
        cabinProductOperations.readActive.internalCall({}),
    ])
    page = await mountedInFakeDocument(<StateWrapper
        cabinAvailability={cabinAvailability}
        releaseUntil={date(60)}
        cabinProducts={cabinProducts}
        pricePeriods={pricePeriods}
    />)
}

function priceCabin(pricePeriodId: number, cronInterval = '* * *') {
    return prisma.cabinProductPrice.create({
        data: { description: '', price: 1000_00, memberShare: 0, cronInterval, cabinProductId, pricePeriodId },
    })
}

function bookedProducts() {
    return prisma.bookingProduct.findMany({ select: { cabinProductId: true, quantity: true } })
}

function inputWith(prop: string, value: string) {
    const found = page.all('INPUT').find(input => propsOf(input)[prop] === value)
    if (!found) throw new Error(`No input with ${prop} "${value}".`)
    return found
}
