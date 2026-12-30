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
        await expectCabinBooked()
    })

    test.each([
        'numberOfMembers', 'numberOfNonMembers',
    ] as const)('is booked, takes a whole %s alone, as the server does', async (name) => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        await priceCabin(current.id)
        const input = () => inputWith('name', name)
        await openPage()
        await page.press('Velg netter')

        await page.typeIn(input(), '0.5')
        expect(propsOf(input()).value).toBe(0)
        await page.typeIn(input(), '2')
        await page.typeIn(input(), '2.5')
        await page.typeIn(input(), '-1')
        expect(propsOf(input()).value).toBe(2)

        await expect(cabinBookingOperations.createCabinBookingUserAttached({
            params: { userId, bookingProducts: [{ cabinProductId, quantity: 1 }] },
            data: { ...mockStay, acceptedTerms: true, numberOfMembers: 0, numberOfNonMembers: 0, [name]: 2.5 },
            session: mockSignedIn.session,
        })).rejects.toMatchObject({ errorCode: 'BAD DATA' })

        await expectCabinBooked()
        expect(await prisma.booking.findFirstOrThrow()).toMatchObject({ [name]: 2 })
    })
})

describe('the booking page, when the whole cabin has a price and', () => {
    let bedProductId: number

    beforeEach(async () => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        await priceCabin(current.id)
        await prisma.cabinProductPrice.deleteMany({ where: { product: { type: 'BED' } } })
        await prisma.cabinProduct.deleteMany({ where: { type: 'BED' } })
        bedProductId = (await prisma.cabinProduct.create({ data: { name: 'Seng', type: 'BED', amount: 3 } })).id
    })

    test('no bed is a product, says the beds have no price and books the cabin', async () => {
        await prisma.cabinProduct.delete({ where: { id: bedProductId } })

        await expectNoPriceFrom(mockStay.start, 'BED')
        await expectCabinBooked()
    })

    test('no bed has a price at all, says what the server does and books the cabin', async () => {
        await expectNoPriceFrom(mockStay.start, 'BED')
        await expectServerToSayTheSame('BED', bedProductId)
        await expectCabinBooked()
    })

    test('a bed has a price in a period not released alone, says what the server does and books the cabin', async () => {
        const { releaseUntil } = await prisma.releasePeriod.findFirstOrThrow({ orderBy: { releaseUntil: 'desc' } })
        const unreleased = await prisma.pricePeriod.create({ data: { validFrom: releaseUntil } })
        await priceProduct(bedProductId, unreleased.id)

        await expectNoPriceFrom(mockStay.start, 'BED')
        await expectServerToSayTheSame('BED', bedProductId)
        await expectCabinBooked()
    })

    test('one bed type of two has a price, offers and books that one alone', async () => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        const priced = await prisma.cabinProduct.create({ data: { name: 'Køyeseng', type: 'BED', amount: 3 } })
        await priceProduct(priced.id, current.id)

        await openPage()
        await page.press('Velg netter')
        await choose('BED')
        expect(page.all('INPUT').map(input => propsOf(input).name)).not.toContain(`product-${bedProductId}`)

        await expectBedBooked(priced.id)
    })
})

describe('the booking page with no bed chosen', () => {
    let bedProductId: number

    beforeEach(async () => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        await priceCabin(current.id)
        await prisma.cabinProductPrice.deleteMany({ where: { product: { type: 'BED' } } })
        await prisma.cabinProduct.deleteMany({ where: { type: 'BED' } })
        bedProductId = (await prisma.cabinProduct.create({ data: { name: 'Seng', type: 'BED', amount: 3 } })).id
        await priceProduct(bedProductId, current.id)
        await openPage()
    })

    test('asks for one and offers no booking, before and after the nights are chosen', async () => {
        await choose('BED')
        expectBedAskedFor()

        await page.press('Velg netter')
        expectBedAskedFor()
    })

    test('offers the booking once a bed is chosen, and not when it is taken away again', async () => {
        await page.press('Velg netter')
        await expectBedBooked()
        expect(page.text()).not.toContain('Velg minst én seng.')

        await page.typeIn(inputWith('name', `product-${bedProductId}`), '0')
        expectBedAskedFor()
    })

    test('takes a whole number of beds alone, as the server does', async () => {
        const bedInput = () => inputWith('name', `product-${bedProductId}`)
        await choose('BED')
        await page.press('Velg netter')

        await page.typeIn(bedInput(), '0.5')
        expect(propsOf(bedInput()).value).toBe(0)
        expectBedAskedFor()

        await page.typeIn(bedInput(), '2')
        await page.typeIn(bedInput(), '2.5')
        expect(propsOf(bedInput()).value).toBe(2)

        await expect(cabinBookingOperations.createBedBookingUserAttached({
            params: { userId, bookingProducts: [{ cabinProductId: bedProductId, quantity: 2.5 }] },
            data: { ...mockStay, acceptedTerms: true, numberOfMembers: 0, numberOfNonMembers: 0 },
            session: mockSignedIn.session,
        })).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
    })

    test('books the whole cabin', async () => {
        await choose('BED')
        await page.press('Velg netter')
        await expectCabinBooked()
    })

    test('is refused by the server too', async () => {
        await expect(cabinBookingOperations.createBedBookingUserAttached({
            params: { userId, bookingProducts: [] },
            data: { ...mockStay, acceptedTerms: true, numberOfMembers: 0, numberOfNonMembers: 0 },
            session: mockSignedIn.session,
        })).rejects.toMatchObject({ errors: [{ message: 'Sengebookinger må inneholde minst ett produkt.' }] })
    })

    function expectBedAskedFor() {
        expect(page.all('P').filter(paragraph => propsOf(paragraph).role === 'alert').map(textOf))
            .toEqual(['Velg minst én seng.'])
        expect(page.text()).not.toContain('Betal og book')
    }
})

describe('the booking page refreshed after the beds are chosen', () => {
    let earlierBedId: number
    let chosenBedId: number
    let currentPeriodId: number

    beforeEach(async () => {
        const [current] = await cabinPricePeriodOperations.readPublicPeriods.internalCall({})
        currentPeriodId = current.id
        await prisma.cabinProductPrice.deleteMany({ where: { product: { type: 'BED' } } })
        await prisma.cabinProduct.deleteMany({ where: { type: 'BED' } })
        earlierBedId = (await prisma.cabinProduct.create({ data: { name: 'Seng', type: 'BED', amount: 3 } })).id
        chosenBedId = (await prisma.cabinProduct.create({ data: { name: 'Køyeseng', type: 'BED', amount: 3 } })).id
        await priceProduct(chosenBedId, currentPeriodId)
    })

    test('with the same beds, keeps the number and the dates and books them', async () => {
        await openPageWithTwoBedsChosen()

        await refreshPage()

        await expectTwoBedsBooked()
    })

    test('with one more bed after the one chosen, keeps the number at the one chosen and books it', async () => {
        await openPageWithTwoBedsChosen()

        const later = await prisma.cabinProduct.create({ data: { name: 'Madrass', type: 'BED', amount: 3 } })
        await priceProduct(later.id, currentPeriodId)
        await refreshPage()

        expect(numberOf(later.id)).toBe(0)
        await expectTwoBedsBooked()
    })

    test('with one more bed before the one chosen, keeps the number at the one chosen and books it', async () => {
        await openPageWithTwoBedsChosen()

        await priceProduct(earlierBedId, currentPeriodId)
        await refreshPage()

        expect(numberOf(earlierBedId)).toBe(0)
        await expectTwoBedsBooked()
    })

    test('without a bed that stood before the one chosen, keeps the number at the one chosen and books it', async () => {
        await priceProduct(earlierBedId, currentPeriodId)
        await openPageWithTwoBedsChosen()
        await page.typeIn(inputWith('name', `product-${earlierBedId}`), '1')

        await prisma.cabinProductPrice.deleteMany({ where: { cabinProductId: earlierBedId } })
        await refreshPage()

        await expectTwoBedsBooked()
    })

    test('with a bed after the one chosen in place of one before it, books the one chosen', async () => {
        await priceProduct(earlierBedId, currentPeriodId)
        await openPageWithTwoBedsChosen()

        await prisma.cabinProductPrice.deleteMany({ where: { cabinProductId: earlierBedId } })
        const later = await prisma.cabinProduct.create({ data: { name: 'Madrass', type: 'BED', amount: 3 } })
        await priceProduct(later.id, currentPeriodId)
        await refreshPage()

        await expectTwoBedsBooked()
    })

    async function openPageWithTwoBedsChosen() {
        await openPage()
        await choose('BED')
        await page.press('Velg netter')
        await page.typeIn(inputWith('name', `product-${chosenBedId}`), '2')
    }

    async function expectTwoBedsBooked() {
        expect(numberOf(chosenBedId)).toBe(2)
        await page.press('Betal og book')

        expect(await bookedProducts()).toEqual([{ cabinProductId: chosenBedId, quantity: 2 }])
    }

    function numberOf(bedProductId: number) {
        return propsOf(inputWith('name', `product-${bedProductId}`)).value
    }
})

async function expectNoPriceFrom(night: Date, bookingType: 'CABIN' | 'BED' = 'CABIN') {
    await openPage()
    await choose(bookingType)
    await page.press('Velg netter')

    expect(page.text()).toContain(`Det finnes ingen pris for ${night.toISOString().slice(0, 10)}.`)
    expect(page.text()).not.toContain('Betal og book')
}

/** The server refuses the product for the same nights with what the page shows. */
async function expectServerToSayTheSame(bookingType: 'CABIN' | 'BED' = 'CABIN', productId = cabinProductId) {
    const reservation = {
        params: { userId, bookingProducts: [{ cabinProductId: productId, quantity: 1 }] },
        data: { ...mockStay, acceptedTerms: true, numberOfMembers: 0, numberOfNonMembers: 0 },
        session: mockSignedIn.session,
    }
    const reserved: Promise<unknown> = bookingType === 'CABIN'
        ? cabinBookingOperations.createCabinBookingUserAttached(reservation)
        : cabinBookingOperations.createBedBookingUserAttached(reservation)
    const refusal = await reserved.catch((error: unknown) => error)

    const [shown] = page.all('P').filter(paragraph => propsOf(paragraph).role === 'alert')
    expect(refusal).toMatchObject({ errorCode: 'BAD PARAMETERS', errors: [{ message: textOf(shown) }] })
}

async function expectCabinBooked() {
    await choose('CABIN')
    await page.press('Betal og book')

    expect(await bookedProducts()).toEqual([{ cabinProductId, quantity: 1 }])
}

async function expectBedBooked(bedProductId?: number) {
    const bed = await prisma.cabinProduct.findFirstOrThrow({
        where: { type: 'BED', id: bedProductId },
        orderBy: { id: 'asc' },
    })
    await choose('BED')
    await page.typeIn(inputWith('name', `product-${bed.id}`), '1')
    await page.press('Betal og book')

    expect(await bookedProducts()).toEqual([{ cabinProductId: bed.id, quantity: 1 }])
}

function choose(bookingType: 'CABIN' | 'BED') {
    return page.typeIn(inputWith('value', bookingType), bookingType)
}

async function openPage() {
    page = await mountedInFakeDocument(await pageAsRead())
}

async function refreshPage() {
    await page.render(await pageAsRead())
}

async function pageAsRead() {
    const [cabinAvailability, pricePeriods, cabinProducts] = await Promise.all([
        cabinBookingOperations.readAvailability.internalCall({}),
        cabinPricePeriodOperations.readPublicPeriods.internalCall({}),
        cabinProductOperations.readActive.internalCall({}),
    ])
    return <StateWrapper
        cabinAvailability={cabinAvailability}
        releaseUntil={date(60)}
        cabinProducts={cabinProducts}
        pricePeriods={pricePeriods}
    />
}

function priceCabin(pricePeriodId: number, cronInterval?: string) {
    return priceProduct(cabinProductId, pricePeriodId, cronInterval)
}

function priceProduct(productId: number, pricePeriodId: number, cronInterval = '* * *') {
    return prisma.cabinProductPrice.create({
        data: { description: '', price: 1000_00, memberShare: 0, cronInterval, cabinProductId: productId, pricePeriodId },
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
