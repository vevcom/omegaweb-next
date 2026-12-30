import { isHandler, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { createTestUser } from 'tests/users'
import { testSession } from 'tests/utils'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import PopUpProvider from '@/contexts/PopUp'
import { DomainContext } from '@/lib/sites/context'
import { stripe } from '@/lib/stripe'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, useImperativeHandle } from 'react'
import type { ReactNode, Ref } from 'react'
import type { StripePaymentRef } from '@/components/Stripe/StripePayment'
import type { AnySession } from '@/auth/session/Session'
import type { BookingType } from '@/prisma-generated-pn-types'
import type StateWrapperComponent from '@/app/(omegaweb)/cabin/book/StateWrapper'
import type * as BookingActions from '@/capabilities/cabin/booking/actions'

const march = (date: number) => new Date(Date.UTC(2026, 2, date))
const balance = 10_000_00
const waitsForPayment = 'Du har en reservasjon som venter på betaling.'
const visitorContact = {
    firstname: 'Gjest',
    lastname: 'Gjestesen',
    email: 'gjest@example.com',
    mobile: '12345678',
}
const realNow = performance.now.bind(performance)

jest.setTimeout(30_000)

const mockSignedIn: { session: AnySession } = { session: testSession({}) }
const mockServer = {
    answers: true,
    clockBehindMs: 0,
    beforeAnswer: () => Promise.resolve(),
    beforeReserving: () => Promise.resolve(),
    timesAnswered: 0,
}
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/cabin/book')
const mockRefresh = jest.fn()
const mockCheckCard = jest.fn<StripePaymentRef['submit']>()
const mockConfirmCard = jest.fn<StripePaymentRef['confirmPayment']>()

// The session, the router and the domain are read from providers a page has. The page is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSignedIn.session }),
}))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: {
        fromNextAuth: () => (mockServer.answers
            ? Promise.resolve(mockSignedIn.session)
            : Promise.reject(new TypeError('Failed to fetch'))),
    },
}))
jest.mock('../../src/app/_capabilities/cabin/booking/actions', () => {
    const actual = jest.requireActual<typeof BookingActions>('../../src/app/_capabilities/cabin/booking/actions')
    return {
        ...actual,
        createBedBookingUserAttachedAction: async (
            ...args: Parameters<typeof actual.createBedBookingUserAttachedAction>
        ) => {
            await mockServer.beforeReserving()
            return actual.createBedBookingUserAttachedAction(...args)
        },
        readCabinBookingPaymentDeadlineAction: async (
            ...args: Parameters<typeof actual.readCabinBookingPaymentDeadlineAction>
        ) => {
            const { clockBehindMs, beforeAnswer } = mockServer
            if (clockBehindMs) jest.setSystemTime(Date.now() - clockBehindMs)
            try {
                const answer = await actual.readCabinBookingPaymentDeadlineAction(...args)
                if (clockBehindMs) jest.setSystemTime(Date.now() + clockBehindMs)
                await beforeAnswer()
                return answer
            } finally {
                mockServer.timesAnswered += 1
            }
        },
    }
})
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({ refresh: mockRefresh }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../src/app/_components/Stripe/StripeProvider', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/app/_components/Stripe/StripePayment', () => ({
    __esModule: true,
    default: function MockCard({ ref }: { ref: Ref<StripePaymentRef> }) {
        useImperativeHandle(ref, () => ({
            submit: mockCheckCard,
            confirmPayment: mockConfirmCard,
            confirmSetup: () => Promise.resolve(null),
        }))
        return <p>Kort</p>
    },
}))
const loading = import('@/app/(omegaweb)/cabin/book/StateWrapper')
let StateWrapper: typeof StateWrapperComponent

let userId: number
let memberSession: AnySession
let bedProductId: number
let stored: Map<string, string>
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    StateWrapper = (await loading).default
    replaceStripe()
    const user = await createTestUser('cabin-cleared')
    userId = user.id
    memberSession = testSession({ user, permissions: ['CABIN_USE', 'LEDGER_USE'] })
    const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
    await ledgerMovementOperations.createDeposit.internalCall({
        params: { ledgerAccountId: account.id },
        data: { provider: 'MANUAL', funds: balance },
    })

    await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Hyttekonto', special: 'CABIN' } })
    await prisma.releasePeriod.create({ data: { releaseTime: march(1), releaseUntil: march(30) } })
    const { id: pricePeriodId } = await prisma.pricePeriod.create({ data: { validFrom: march(1) } })
    await prisma.cabinProductPrice.deleteMany()
    await prisma.cabinProduct.deleteMany()
    const CabinProductPrice = { create: { description: '', price: 100_00, memberShare: 0, pricePeriodId } }
    await prisma.cabinProduct.create({ data: { name: 'Hele hytta', type: 'CABIN', amount: 1, CabinProductPrice } })
    bedProductId = (await prisma.cabinProduct.create({
        data: { name: 'Seng', type: 'BED', amount: 3, CabinProductPrice },
    })).id
})

beforeEach(async () => {
    // React renders, and the database is waited for, by what is not faked here.
    jest.useFakeTimers({ now: march(10), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })
    mockRefresh.mockClear()
    mockCheckCard.mockReset().mockResolvedValue(null)
    mockConfirmCard.mockReset()
    Object.assign(mockServer, {
        answers: true,
        clockBehindMs: 0,
        beforeAnswer: () => Promise.resolve(),
        beforeReserving: () => Promise.resolve(),
    })
    mockSignedIn.session = memberSession
    stored = new Map()
    await openPage()
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
    await prisma.ledgerTransaction.updateMany({ data: { bookingId: null } })
    await prisma.bookingProduct.deleteMany()
    await prisma.booking.deleteMany()
})

describe('the booking page, after a booking', () => {
    test('of the whole cabin that went through, has no days chosen once the pop-up has closed', async () => {
        await chooseNights()

        await bookAndPay()
        expect(chosenDays()).toEqual(['12', '13', '14'])
        await wait(2000)

        expect(page.all('FORM')).toEqual([])
        expect(chosenDays()).toEqual([])
        await wait(SUCCESS_FEEDBACK_TIME - 2000)
        expect(mockRefresh).toHaveBeenCalledTimes(1)
    })

    test('that went through after the pop-up was closed by hand, has no days chosen', async () => {
        await chooseNights()

        await bookAndPay({ meanwhile: () => page.press('Lukk') })
        expect(await paidBookings()).toBe(1)
        await wait(2000)

        expect(chosenDays()).toEqual([])
    })

    test('of a bed that went through, has no bed chosen, and books the same nights again', async () => {
        await chooseBedAndNights()
        await bookAndPay()
        await wait(SUCCESS_FEEDBACK_TIME)

        expect(chosenDays()).toEqual([])
        expect(numberOfBeds()).toBe(0)

        await chooseBedAndNights()
        await bookAndPay()
        expect(await paidBookings()).toBe(2)
    })

    test('that went through, keeps the days chosen anew while the payment was under way', async () => {
        await chooseNights()

        await bookAndPay({
            meanwhile: async () => {
                await page.press('Lukk')
                await chooseOtherNights()
            },
        })
        expect(await paidBookings()).toBe(1)
        await wait(SUCCESS_FEEDBACK_TIME)

        await expectOtherNightsBooked()
    })

    test('that went through, keeps the days chosen anew before the pop-up would have closed', async () => {
        await chooseNights()
        await bookAndPay()
        await wait(1000)
        await page.press('Lukk')
        await chooseOtherNights()

        await wait(SUCCESS_FEEDBACK_TIME)

        await expectOtherNightsBooked()
    })

    test('of a bed that went through, keeps the number of beds chosen anew, and not the days booked', async () => {
        await chooseBedAndNights()
        await bookAndPay()
        await page.press('Lukk')
        await chooseBeds('2')

        await wait(SUCCESS_FEEDBACK_TIME)

        expect(numberOfBeds()).toBe(2)
        expect(chosenDays()).toEqual([])
    })

    test('that went through, keeps the pop-up of another open, whose card may be refused and tried again', async () => {
        await reloadPage({ availableBalance: 0 })
        const [first, second] = [cardUnderWay(), cardUnderWay()]
        await chooseNights()
        const firstPayment = await startPayingByCard()
        await page.press('Lukk')
        await chooseOtherNights()
        const secondPayment = await startPayingByCard()

        await settlePayments(await bookingFrom(12), 'SUCCEEDED')
        first.answer(null)
        await firstPayment.over()
        await wait(2000)
        expect(showsCard()).toBe(true)

        await settlePayments(await bookingFrom(20), 'FAILED')
        second.answer('Kortet ble avvist.')
        await secondPayment.over()
        expect(page.text()).toContain('Kortet ble avvist.')

        const third = cardUnderWay()
        const { over } = await submitForm()
        await until(() => mockConfirmCard.mock.calls.length > 2)
        expect(mockConfirmCard).toHaveBeenCalledTimes(3)
        third.answer('Kortet ble avvist.')
        await over()
        expect(await prisma.booking.count()).toBe(2)
    })

    describe.each([
        ['other nights, with the bed left as it was', chooseOtherNights, ['20', '21', '22'], '1'],
        ['the same nights, and two beds', () => chooseBeds('2'), ['12', '13', '14'], '2'],
    ])('of a bed that went through, while another is made of %s,', (_, choose, nights, beds) => {
        async function firstUnderWayAndOtherChosen() {
            await reloadPage({ availableBalance: 0 })
            await chooseBedAndNights()
            const card = cardUnderWay()
            const payment = await startPayingByCard()
            const { id } = await prisma.booking.findFirstOrThrow()
            await page.press('Lukk')
            await choose()
            return async () => {
                await settlePayments(id, 'SUCCEEDED')
                card.answer(null)
                await payment.over()
                await wait(2000)
                expect(chosenDays()).toEqual(nights)
                expect(numberOfBeds()).toBe(Number(beds))
            }
        }

        test('keeps its pop-up, which shows that the card is refused', async () => {
            const firstGoesThrough = await firstUnderWayAndOtherChosen()
            const card = cardUnderWay()
            const payment = await startPayingByCard()

            await firstGoesThrough()
            expect(showsCard()).toBe(true)

            card.answer('Kortet ble avvist.')
            await payment.over()
            expect(page.text()).toContain('Kortet ble avvist.')
        })

        test('keeps its pop-up when it is open and not sent', async () => {
            const firstGoesThrough = await firstUnderWayAndOtherChosen()
            await page.press('Betal og book')
            await until(showsCard)

            await firstGoesThrough()

            expect(showsCard()).toBe(true)
            expect(page.text()).toContain(`Totalt for oppholdet: ${beds === '2' ? '400' : '200'}`)
        })

        test('keeps what it is made of when it is reserved and its pop-up is closed', async () => {
            const firstGoesThrough = await firstUnderWayAndOtherChosen()
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await startPayingByCard()).over()
            await page.press('Lukk')

            await firstGoesThrough()
        })
    })

    test('of a bed that went through, keeps another whose days were chosen anew and paid for again', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseBedAndNights()
        const card = cardUnderWay()
        const payment = await startPayingByCard()
        await page.press('Lukk')
        await chooseOtherNights()
        await payAndBeDeclined(20)
        await chooseNights()
        await chooseOtherNights()
        await payAndBeDeclined(20)

        await settlePayments(await bookingFrom(12), 'SUCCEEDED')
        card.answer(null)
        await payment.over()
        await wait(2000)

        expect(await prisma.booking.count()).toBe(2)
        expect(chosenDays()).toEqual(['20', '21', '22'])
        expect(numberOfBeds()).toBe(1)
    })

    describe.each(['BED', 'CABIN'] as const)('of type %s that went through, with its pop-up opened again', type => {
        test.each([
            ['as it was', () => Promise.resolve()],
            ['for the same days and beds chosen anew', async () => {
                await chooseOtherNights()
                await pressDay('12')
                await pressDay('14')
                if (type === 'BED') {
                    await chooseBeds('2')
                    await chooseBeds('1')
                }
            }],
        ])('%s, closes it and has nothing chosen, so that it is not paid for twice', async (_, choose) => {
            await reloadPage({ availableBalance: 0 })
            if (type === 'BED') await chooseBedAndNights()
            else await chooseNights()
            const card = cardUnderWay()
            const payment = await startPayingByCard()
            await page.press('Lukk')
            await choose()
            expect(chosenDays()).toEqual(['12', '13', '14'])
            await page.press('Betal og book')
            await until(showsCard)

            await settlePayments(await bookingFrom(12), 'SUCCEEDED')
            card.answer(null)
            await payment.over()
            await wait(2000)

            expect(page.all('FORM').length).toBe(0)
            expect(chosenDays()).toEqual([])
            if (type === 'BED') expect(numberOfBeds()).toBe(0)
        })
    })

    describe('that is paid for by card, while', () => {
        /** Begins to pay for a booking from the 12th, closes its pop-up, and gives what lets it go through. */
        async function firstUnderWay(type: BookingType) {
            await reloadPage({ availableBalance: 0 })
            if (type === 'BED') await chooseBedAndNights()
            else await chooseNights()
            const card = cardUnderWay()
            const payment = await startPayingByCard()
            const id = await bookingFrom(12)
            await page.press('Lukk')
            return async () => {
                await settlePayments(id, 'SUCCEEDED')
                card.answer(null)
                await payment.over()
                await wait(2000)
            }
        }

        async function openPopUp() {
            await page.press('Betal og book')
            await until(showsCard)
        }

        function expectNothingChosen() {
            expect(page.all('FORM').length).toBe(0)
            expect(chosenDays()).toEqual([])
        }

        test('another note was tried, declined and taken out, is not offered for payment again', async () => {
            const firstGoesThrough = await firstUnderWay('BED')
            await openPopUp()
            await page.typeIn(inputWith('name', 'tenantNotes'), 'Hei')
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await submitForm()).over()
            await page.typeIn(inputWith('name', 'tenantNotes'), '')

            await firstGoesThrough()
            expectNothingChosen()
            expect(numberOfBeds()).toBe(0)
        })

        test('it is pressed again as it goes through, with another note tried between, is paid for once', async () => {
            await reloadPage({ availableBalance: 0 })
            await chooseBedAndNights()
            const card = cardUnderWay()
            const payment = await startPayingByCard()
            const first = await bookingFrom(12)
            await page.press('Lukk')
            await openPopUp()
            await page.typeIn(inputWith('name', 'tenantNotes'), 'Hei')
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await submitForm()).over()
            await page.typeIn(inputWith('name', 'tenantNotes'), '')
            await settlePayments(first, 'SUCCEEDED')
            card.answer(null)
            await payment.over()
            await wait(500)

            await (await submitForm()).over()
            expect(mockConfirmCard).toHaveBeenCalledTimes(2)
            expect(await prisma.booking.count()).toBe(2)
            await wait(1500)
            expectNothingChosen()
            expect(numberOfBeds()).toBe(0)
        })

        test('it ran out and the same was pressed again and declined, is not offered for payment again', async () => {
            const firstGoesThrough = await firstUnderWay('BED')
            await wait(11 * 60 * 1000)
            await openPopUp()
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await submitForm()).over()
            expect(page.text()).toContain('Kortet ble avvist.')

            await firstGoesThrough()
            expectNothingChosen()
            expect(numberOfBeds()).toBe(0)
        })

        test('two beds were tried, declined and made one again, is not offered for payment again', async () => {
            const firstGoesThrough = await firstUnderWay('BED')
            await chooseBeds('2')
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await startPayingByCard()).over()
            await page.press('Lukk')
            await chooseBeds('1')
            await openPopUp()

            await firstGoesThrough()
            expectNothingChosen()
            expect(numberOfBeds()).toBe(0)
        })

        test('one with its own note was declined, and its days chosen anew, leaves that one', async () => {
            const firstGoesThrough = await firstUnderWay('BED')
            await openPopUp()
            await page.typeIn(inputWith('name', 'tenantNotes'), 'Hei')
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await submitForm()).over()
            await page.press('Lukk')
            await chooseOtherNights()
            await pressDay('12')
            await pressDay('14')
            await openPopUp()

            await firstGoesThrough()
            expect(showsCard()).toBe(true)
            expect(chosenDays()).toEqual(['12', '13', '14'])
            expect(numberOfBeds()).toBe(1)
        })

        test('beds were typed and left for the whole cabin again, is not offered for payment again', async () => {
            const firstGoesThrough = await firstUnderWay('CABIN')
            await page.typeIn(inputWith('value', 'BED'), 'BED')
            await chooseBeds('2')
            await page.typeIn(inputWith('value', 'CABIN'), 'CABIN')
            await openPopUp()

            await firstGoesThrough()
            expectNothingChosen()
        })

        test('the card of a second press is checked, reserves nothing for it once its pop-up is gone', async () => {
            const firstGoesThrough = await firstUnderWay('BED')
            await openPopUp()
            await page.typeIn(inputWith('name', 'tenantNotes'), 'Hei')
            const checking = held()
            mockCheckCard.mockReturnValueOnce(checking.over.then(() => null))
            const second = await submitForm()

            await firstGoesThrough()
            expectNothingChosen()
            checking.letGo()
            await second.over()
            expect(await prisma.booking.count()).toBe(1)
        })
    })

    test('of a bed that went through, keeps another that is still being reserved with its own note', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseBedAndNights()
        const card = cardUnderWay()
        const payment = await startPayingByCard()
        const first = await bookingFrom(12)
        await page.press('Lukk')
        await page.press('Betal og book')
        await until(showsCard)
        await page.typeIn(inputWith('name', 'tenantNotes'), 'Hei')
        const reserving = reservingUnderWay()
        mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
        const second = await submitForm()

        await settlePayments(first, 'SUCCEEDED')
        card.answer(null)
        await payment.over()
        await wait(2000)
        expect(showsCard()).toBe(true)
        expect(chosenDays()).toEqual(['12', '13', '14'])

        reserving.letGo()
        await second.over()
        expect(page.text()).toContain('Kortet ble avvist.')
        expect(numberOfBeds()).toBe(1)
    })

    test('by a card that fails once it is confirmed, says so and is not taken for booked', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseNights()
        failOnceConfirmed()
        await (await startPayingByCard()).over()

        expect(page.text()).toContain('Betalingen gikk ikke gjennom.')
        await wait(SUCCESS_FEEDBACK_TIME)
        expect(showsCard()).toBe(true)
        expect(chosenDays()).toEqual(['12', '13', '14'])
        expect(mockRefresh).not.toHaveBeenCalled()
    })

    test('paid for after a reload by a card that fails once it is confirmed, says so and still waits', async () => {
        await reserveAndStore()
        await reloadPage({ availableBalance: 0 })
        await page.press('Fullfør betaling')
        await until(showsCard)
        failOnceConfirmed()
        await submitPopUp()

        expect(page.text()).toContain('Betalingen gikk ikke gjennom.')
        expect(page.text()).toContain(waitsForPayment)
        expect(stored.size).toBe(1)
    })

    describe('of a visitor,', () => {
        beforeEach(async () => {
            mockSignedIn.session = testSession({ permissions: ['CABIN_USE', 'LEDGER_USE'] })
            await reloadPage()
        })

        test('by a card that fails once it is confirmed, says so and is not taken for booked', async () => {
            await chooseNights()
            await fillInContact()
            failOnceConfirmed()
            await (await startPayingByCard()).over()

            expect(page.text()).toContain('Betalingen gikk ikke gjennom.')
            await wait(SUCCESS_FEEDBACK_TIME)
            expect(showsCard()).toBe(true)
            expect(chosenDays()).toEqual(['12', '13', '14'])
            expect(mockRefresh).not.toHaveBeenCalled()
        })

        test('paid for after a reload by a card that fails once it is confirmed, says so and still waits', async () => {
            await reserveAndStoreAsVisitor()
            await reloadPage()
            await page.press('Fullfør betaling')
            await until(showsCard)
            failOnceConfirmed()
            await submitPopUp()

            expect(page.text()).toContain('Betalingen gikk ikke gjennom.')
            expect(page.text()).toContain(waitsForPayment)
            expect(stored.size).toBe(1)
        })
    })

    test('that was refused, keeps the days and the bed', async () => {
        await chooseBedAndNights()
        await bookElsewhere('CABIN', 12, 14)

        await bookAndPay()
        expect(page.text()).toContain('Hytta er ikke tilgjengelig i den perioden.')
        await page.press('Lukk')

        expect(chosenDays()).toEqual(['12', '13', '14'])
        expect(numberOfBeds()).toBe(1)
        expect(await paidBookings()).toBe(0)
    })
})

describe('the days chosen on the booking page, when a refresh brings', () => {
    test.each([
        ['the first night', 11, 13],
        ['the last night', 13, 15],
        ['every night', 12, 14],
    ])('a booking over %s, are let go of with their price', async (_, start, end) => {
        await chooseNights()
        expect(page.text()).toContain('Total pris 200.00')

        await bookElsewhere('CABIN', start, end)
        await refreshPage()

        expect(chosenDays()).toEqual([])
        expect(page.text()).toContain('Total pris 0.00')
        await pressDay('16')
        await pressDay('18')
        expect(chosenDays()).toEqual(['16', '17', '18'])
        await bookAndPay()
        expect(await paidBookings()).toBe(1)
    })

    test('bookings that end and start on the days the stay does, are kept and booked', async () => {
        await chooseNights()
        await bookElsewhere('CABIN', 11, 12)
        await bookElsewhere('CABIN', 14, 16)
        await refreshPage()

        expect(chosenDays()).toEqual(['12', '13', '14'])
        await bookAndPay()
        expect(await paidBookings()).toBe(1)
    })

    test('a booking over the first day, with no last day chosen yet, are let go of', async () => {
        await pressDay('12')
        await bookElsewhere('CABIN', 11, 13)
        await refreshPage()

        expect(chosenDays()).toEqual([])
    })

    test('a booking from the first day\'s eve, with no last day chosen yet, are kept', async () => {
        await pressDay('12')
        await bookElsewhere('CABIN', 11, 12)
        await refreshPage()

        expect(chosenDays()).toEqual(['12'])
    })

    test('a booking of a bed, are kept for a bed and let go of for the whole cabin', async () => {
        await chooseBedAndNights()
        await bookElsewhere('BED', 12, 14)
        await refreshPage()
        expect(chosenDays()).toEqual(['12', '13', '14'])

        await page.typeIn(inputWith('value', 'CABIN'), 'CABIN')
        expect(chosenDays()).toEqual([])
    })

    test('a booking of the whole cabin, are let go of for a bed, and the bed is kept', async () => {
        await chooseBedAndNights()
        await bookElsewhere('CABIN', 13, 14)
        await refreshPage()

        expect(chosenDays()).toEqual([])
        expect(numberOfBeds()).toBe(1)
    })

    test('the reservation made of them, are kept with their price, and let go of for another kind', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseNights()
        const card = cardUnderWay()
        const payment = await startPayingByCard()

        await refreshPage({ availableBalance: 0 })
        expect(chosenDays()).toEqual(['12', '13', '14'])
        expect(page.text()).toContain('Total pris 200.00')

        card.answer('Kortet ble avvist.')
        await payment.over()
        await page.press('Lukk')
        await page.typeIn(inputWith('value', 'BED'), 'BED')
        expect(chosenDays()).toEqual([])
    })

    test('the reservation made of them, are kept when they were chosen anew and are paid for again', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseNights()
        await payAndBeDeclined(12)
        await chooseOtherNights()
        await chooseNights()
        cardUnderWay()
        await startPayingByCard()

        await refreshPage({ availableBalance: 0 })

        expect(chosenDays()).toEqual(['12', '13', '14'])
        expect(page.text()).toContain('Total pris 200.00')
        expect(await prisma.booking.count()).toBe(1)
    })

    test('no answer on the reservation made of them, are kept while its card is confirmed', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseNights()
        cardUnderWay()
        await startPayingByCard()
        jest.setSystemTime(march(10).getTime() + 12 * 60 * 1000)

        for (const answers of [false, true]) {
            mockServer.answers = answers
            await refreshPage({ availableBalance: 0 })
            await wait(0)
            expect(chosenDays()).toEqual(['12', '13', '14'])
            expect(page.text()).toContain('Total pris 200.00')
            expect(showsCard()).toBe(true)
        }
    })

    test('a booking made after the reservation of them ran out, are let go of, and not before', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseNights()
        const card = cardUnderWay()
        const payment = await startPayingByCard()
        await settlePayments(await bookingFrom(12), 'FAILED')
        card.answer('Kortet ble avvist.')
        await payment.over()
        await page.press('Lukk')

        jest.setSystemTime(march(10).getTime() + 12 * 60 * 1000)
        await refreshPage()
        await wait(0)
        expect(chosenDays()).toEqual(['12', '13', '14'])

        jest.setSystemTime(march(10).getTime() + 31 * 60 * 1000)
        await bookElsewhere('CABIN', 12, 14)
        await refreshPage()
        await until(() => chosenDays().length === 0)
        expect(page.text()).toContain('Total pris 0.00')
    })
})

describe('the reservation the booking page holds', () => {
    test('is let go of once the booking is paid for, as the pop-up closes', async () => {
        await chooseNights()
        await bookAndPay()
        await wait(2000)

        expect(stored.size).toBe(0)
        await reloadPage()
        expect(page.text()).not.toContain(waitsForPayment)
    })

    test('is not shown by a reload right after the payment, before the pop-up has closed', async () => {
        await chooseNights()
        await bookAndPay()

        await reloadPage()

        await expectNoneHeld()
    })

    test('is found by a reload while it waits, and let go of once paid for there', async () => {
        await reserveAndStore()
        await reloadPage()
        expect(page.text()).toContain(waitsForPayment)

        await bookAndPay({ opening: 'Fullfør betaling' })
        expect(await paidBookings()).toBe(1)
        await wait(2000)
        expect(mockRefresh).toHaveBeenCalledTimes(1)
        await refreshPage()

        await expectNoneHeld()
    })

    test('is let go of when it was paid for in another tab', async () => {
        const { id: bookingId, secret, totalPrice } = await reserveAndStore()
        await cabinBookingOperations.createPayment({
            params: { bookingId, secret, paidById: userId, amountFromBalance: totalPrice },
            data: {},
            session: mockSignedIn.session,
        })

        await reloadPage()

        await expectNoneHeld()
    })

    test('is let go of when it was canceled elsewhere', async () => {
        const { id } = await reserveAndStore()
        await prisma.booking.update({ where: { id }, data: { canceled: new Date() } })

        await reloadPage()

        await expectNoneHeld()
    })

    test('is let go of when it has run out by the server, whatever the browser remembers', async () => {
        const { id } = await reserveAndStore()
        await prisma.booking.update({ where: { id }, data: { transactionTimeout: new Date(Date.now() - 1) } })

        await reloadPage()

        await expectNoneHeld()
    })

    test('is kept as long as the server holds it, also past the time it was stored with', async () => {
        const { id } = await reserveAndStore()
        await prisma.booking.update({ where: { id }, data: { transactionTimeout: march(11) } })
        jest.setSystemTime(march(10).getTime() + 20 * 60 * 1000)

        await reloadPage()

        expect(page.text()).toContain(waitsForPayment)
    })

    test('is shown until the time it was stored with when the server gives no answer', async () => {
        await reserveAndStore()
        mockServer.answers = false

        await reloadPage()
        expect(page.text()).toContain(waitsForPayment)
        jest.setSystemTime(march(10).getTime() + 20 * 60 * 1000)
        await reloadPage()
        await expectNoneHeld()
    })

    test('is shown while the server holds it, also when the clock of the browser is ten minutes ahead', async () => {
        await reserveAndStore()
        mockServer.clockBehindMs = 10 * 60 * 1000
        jest.setSystemTime(march(10).getTime() + mockServer.clockBehindMs)

        await reloadPage()

        expect(page.text()).toContain(waitsForPayment)
    })

    test.each([
        ['is cut off', '{"bookingId":1,"secr', true],
        ['has no secret and no time', '{"bookingId":1}', false],
    ])('is none when what is stored %s', async (_, value, isLeft) => {
        stored.set(`cabinBookingReservation:${userId}`, value)

        await reloadPage()

        expect(page.text()).not.toContain(waitsForPayment)
        expect(days()).not.toEqual([])
        expect(stored.size).toBe(isLeft ? 1 : 0)
    })

    describe('of a second booking, reserved while the first is paid for,', () => {
        beforeEach(async () => {
            await reloadPage({ availableBalance: 0 })
            const [first, second] = [cardUnderWay(), cardUnderWay()]
            await chooseNights()
            const firstPayment = await startPayingByCard()
            await page.press('Lukk')
            await chooseOtherNights()
            const secondPayment = await startPayingByCard()

            await settlePayments(await bookingFrom(12), 'SUCCEEDED')
            first.answer(null)
            await firstPayment.over()
            await wait(2000)
            expect(storedReservation()).toMatchObject({ bookingId: await bookingFrom(20) })

            await settlePayments(await bookingFrom(20), 'FAILED')
            second.answer('Kortet ble avvist.')
            await secondPayment.over()
            await reloadPage()
            expect(page.text()).toContain(waitsForPayment)
        })

        test('is still held once the first has gone through, and can be paid for', async () => {
            await bookAndPay({ opening: 'Fullfør betaling' })
            expect(await paidBookings()).toBe(2)
        })

        test('is still held once the first has gone through, and can be given up', async () => {
            await page.press('Avbryt og start på nytt')

            await expectNoneHeld()
            expect(await prisma.booking.findFirst({ where: { start: march(20), canceled: { not: null } } })).not.toBeNull()
        })
    })

    test('is not taken for one waiting by a refresh while its card is confirmed', async () => {
        await reloadPage({ availableBalance: 0 })
        await payFirstByCard()
        await wait(2000)
        await pressDay('20')
        await pressDay('22')
        const second = cardUnderWay()
        const secondPayment = await startPayingByCard()

        await refreshPage({ availableBalance: 0 })
        expect(page.text()).not.toContain(waitsForPayment)
        expect(showsCard()).toBe(true)

        second.answer('Kortet ble avvist.')
        await secondPayment.over()
        expect(page.text()).toContain('Kortet ble avvist.')
        expect(showsCard()).toBe(true)
    })

    test('is kept when the server answers late that the one before it is paid for', async () => {
        await reloadPage({ availableBalance: 0 })
        await payFirstByCard()
        const answer = held()
        mockServer.beforeAnswer = () => answer.over
        await page.render(await pageAsRead({ availableBalance: 0 }))
        await wait(2000)
        await pressDay('20')
        await pressDay('22')
        cardUnderWay()
        await startPayingByCard()

        const { timesAnswered } = mockServer
        answer.letGo()
        await until(() => mockServer.timesAnswered > timesAnswered)

        expect(storedReservation()).toMatchObject({ bookingId: await bookingFrom(20) })
    })

    test.each([
        ['is still under way', false],
        ['has come while the card of the second is checked', true],
    ])('is the one of a second press for the same bed, whose first reservation %s', async (_, reservedFirst) => {
        await reloadPage({ availableBalance: 0 })
        await chooseBedAndNights()
        mockConfirmCard.mockResolvedValue('Kortet ble avvist.')
        const [reserving, checking] = [held(), held()]
        mockServer.beforeReserving = () => reserving.over
        mockCheckCard.mockResolvedValueOnce(null).mockReturnValueOnce(checking.over.then(() => null))

        await page.press('Betal og book')
        await until(showsCard)
        const first = await submitForm()
        await page.press('Lukk')
        await page.press('Betal og book')
        await until(showsCard)
        const second = await submitForm()
        if (reservedFirst) {
            reserving.letGo()
            await first.over()
            checking.letGo()
        } else {
            checking.letGo()
            await wait(0)
            reserving.letGo()
        }
        await first.over()
        await second.over()

        expect(await prisma.booking.count()).toBe(1)
        expect(await bookingPaymentsUnderWay()).toBe(1)
    })

    describe('when a press for other nights is refused,', () => {
        beforeEach(async () => {
            await reloadPage({ availableBalance: 0 })
            await bookElsewhere('CABIN', 20, 22)
        })

        test.each([
            ['a bed, whose card is under way', chooseBedAndNights, false],
            ['a bed, whose card was declined', chooseBedAndNights, true],
            ['the whole cabin, whose card was declined', chooseNights, true],
        ])('is the one of a press for the first nights again, of %s', async (_, choose, declined) => {
            await choose()
            const card = cardUnderWay()
            const payment = await startPayingByCard()
            if (declined) {
                await settlePayments(await bookingFrom(12), 'FAILED')
                card.answer('Kortet ble avvist.')
                await payment.over()
            }
            await page.press('Lukk')

            await chooseOtherNightsAndBeRefused()
            await chooseNights()
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await pressWithCard()).over()

            expect(page.text()).toContain('Kortet ble avvist.')
            expect(await prisma.booking.count({ where: { start: march(12) } })).toBe(1)
            expect(await prisma.ledgerTransaction.count({ where: { bookingId: { not: null } } })).toBe(2)
            expect(await bookingPaymentsUnderWay()).toBe(1)
        })

        test('is the one of a press for the first nights again, also while it is still being made', async () => {
            mockConfirmCard.mockResolvedValue('Kortet ble avvist.')
            await chooseBedAndNights()
            const reserving = reservingUnderWay()
            const first = await pressWithCard()
            await page.press('Lukk')

            await chooseOtherNightsAndBeRefused()
            await chooseNights()
            const again = await pressWithCard()
            reserving.letGo()
            await first.over()
            await again.over()

            expect(await prisma.booking.count({ where: { start: march(12) } })).toBe(1)
        })

        test('is not one that was paid for while the other was asked for', async () => {
            await chooseBedAndNights()
            const card = cardUnderWay()
            const payment = await startPayingByCard()
            await page.press('Lukk')
            await chooseOtherNights()
            const reserving = reservingUnderWay()
            const other = await pressWithCard()
            await page.press('Lukk')
            await settlePayments(await bookingFrom(12), 'SUCCEEDED')
            card.answer(null)
            await payment.over()
            await wait(2000)
            reserving.letGo()
            await other.over()

            await chooseBedAndNights()
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await pressWithCard()).over()

            expect(await prisma.booking.count({ where: { start: march(12) } })).toBe(2)
        })

        test('is not one that was itself refused while the other was asked for', async () => {
            await chooseBedAndNights()
            const { id } = await bookElsewhere('CABIN', 12, 14)
            const reservingFirst = reservingUnderWay()
            const first = await pressWithCard()
            await page.press('Lukk')
            await chooseOtherNights()
            const reservingOther = reservingUnderWay()
            const other = await pressWithCard()
            await page.press('Lukk')
            reservingFirst.letGo()
            await first.over()
            reservingOther.letGo()
            await other.over()

            await prisma.booking.delete({ where: { id } })
            await chooseNights()
            mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
            await (await pressWithCard()).over()

            expect(await prisma.booking.count({ where: { start: march(12) } })).toBe(1)
        })
    })

    test('is left as it was by a press refused for its note, whose refusal a refresh leaves too', async () => {
        await reloadPage({ availableBalance: 0 })
        await chooseNights()
        mockConfirmCard.mockResolvedValue('Kortet ble avvist.')
        const payment = await startPayingByCard()
        await payment.over()
        await settlePayments(await bookingFrom(12), 'FAILED')

        await page.typeIn(inputWith('name', 'tenantNotes'), 'Vi kommer sent.')
        await submitPopUp()
        expect(page.text()).toContain('Hytta er ikke tilgjengelig i den perioden.')
        await refreshPage({ availableBalance: 0 })
        await wait(0)
        expect(page.text()).not.toContain(waitsForPayment)
        expect(page.text()).toContain('Hytta er ikke tilgjengelig i den perioden.')

        await page.typeIn(inputWith('name', 'tenantNotes'), '')
        await submitPopUp()
        expect(page.text()).toContain('Kortet ble avvist.')
        expect(await prisma.booking.count()).toBe(1)
    })

    test('is not brought back by an answer that comes after it was given up', async () => {
        await reserveAndStore()
        await reloadPage()
        const answer = held()
        mockServer.beforeAnswer = () => answer.over
        await page.render(await pageAsRead())
        await page.press('Avbryt og start på nytt')
        await until(() => !page.text().includes(waitsForPayment))

        const { timesAnswered } = mockServer
        answer.letGo()
        await until(() => mockServer.timesAnswered > timesAnswered)
        await wait(0)

        await expectNoneHeld()
    })

    test('is kept when the card is refused, also when the card was chosen last', async () => {
        mockSignedIn.session = testSession({
            user: memberSession.user,
            permissions: ['CABIN_USE', 'LEDGER_USE', 'LEDGER_ADMIN'],
        })
        mockConfirmCard.mockResolvedValue('Kortet ble avvist.')
        await reserveAndStore()
        await reloadPage({ availableBalance: 0 })

        await page.press('Fullfør betaling')
        await page.typeIn(inputWith('value', 'MANUAL'), 'MANUAL')
        await page.typeIn(inputWith('value', 'STRIPE'), 'STRIPE')
        await until(showsCard)
        await submitPopUp()

        expect(page.text()).toContain('Kortet ble avvist.')
        expect(stored.size).toBe(1)
    })
})

/** No test reaches Stripe: the calls the page can make are answered here, and any other throws. */
function replaceStripe() {
    let intents = 0
    Object.assign(stripe.customers, {
        create: () => Promise.resolve({ id: 'cus_test' }),
        retrieve: () => Promise.resolve({ id: 'cus_test' }),
        update: () => Promise.resolve({ id: 'cus_test' }),
    })
    Object.assign(stripe.paymentIntents, {
        create: () => {
            intents += 1
            return Promise.resolve({ id: `pi_${intents}`, client_secret: `pi_${intents}_secret` })
        },
        cancel: (id: string) => Promise.resolve({ id }),
        retrieve: (id: string) => Promise.resolve({ id, status: 'canceled' }),
    })
    const refuses = new Proxy({}, { get: () => { throw new Error('Stripe was called.') } })
    Object.assign(stripe, { _requestSender: refuses })
}

/** Has the next card confirmed wait for the answer it is given: a message it is refused with, or null. */
function cardUnderWay() {
    let answer: (refusal: string | null) => void = () => undefined
    mockConfirmCard.mockReturnValueOnce(new Promise(resolve => { answer = resolve }))
    return { answer: (refusal: string | null) => answer(refusal) }
}

/** Has the next card confirmed be taken by Stripe's element, and the payment then fail. */
function failOnceConfirmed() {
    mockConfirmCard.mockImplementationOnce(async () => {
        await settlePayments(await bookingFrom(12), 'FAILED')
        return null
    })
}

/** Has the next bed reserved wait until it is let go. */
function reservingUnderWay() {
    const { over, letGo } = held()
    mockServer.beforeReserving = () => {
        mockServer.beforeReserving = () => Promise.resolve()
        return over
    }
    return { letGo }
}

/** Fills in who the visitor is, in the pop-up, and closes it. */
async function fillInContact() {
    await page.press('Betal og book')
    await until(showsCard)
    for (const [name, value] of Object.entries(visitorContact)) await page.typeIn(inputWith('name', name), value)
    await page.press('Lukk')
}

/** Opens the pop-up and submits it with the card shown. */
async function pressWithCard() {
    await page.press('Betal og book')
    await until(showsCard)
    return submitForm()
}

/** Opens the pop-up and submits it, and comes back as the card is being confirmed. */
async function startPayingByCard() {
    const confirmed = mockConfirmCard.mock.calls.length
    const sent = await pressWithCard()
    await until(() => mockConfirmCard.mock.calls.length > confirmed)
    expect(mockConfirmCard).toHaveBeenCalledTimes(confirmed + 1)
    return sent
}

/** Pays by a card that is declined for the booking from the date, and closes the pop-up. */
async function payAndBeDeclined(date: number) {
    mockConfirmCard.mockResolvedValueOnce('Kortet ble avvist.')
    await (await startPayingByCard()).over()
    await settlePayments(await bookingFrom(date), 'FAILED')
    await page.press('Lukk')
}

async function payFirstByCard() {
    const first = cardUnderWay()
    await chooseNights()
    const payment = await startPayingByCard()
    await settlePayments(await bookingFrom(12), 'SUCCEEDED')
    first.answer(null)
    await payment.over()
}

/** What Stripe's webhook would do. */
function settlePayments(bookingId: number, state: 'SUCCEEDED' | 'FAILED') {
    return prisma.ledgerTransaction.updateMany({ where: { bookingId }, data: { state } })
}

function bookingPaymentsUnderWay() {
    return prisma.ledgerTransaction.count({ where: { bookingId: { not: null }, state: 'PENDING' } })
}

async function bookingFrom(date: number) {
    return (await prisma.booking.findFirstOrThrow({ where: { start: march(date) } })).id
}

function storedReservation(): unknown {
    return JSON.parse(stored.get(`cabinBookingReservation:${userId}`) ?? 'null')
}

function showsCard() {
    return page.all('P').some(node => textOf(node) === 'Kort')
}

function bookElsewhere(type: 'CABIN' | 'BED', start: number, end: number) {
    return prisma.booking.create({
        data: {
            type,
            start: march(start),
            end: march(end),
            numberOfMembers: 0,
            numberOfNonMembers: 0,
            totalPrice: 0,
            secret: `another from ${start}`,
        },
    })
}

/** Reserves the cabin as an earlier press did, and has the browser remember it. */
async function reserveAndStore() {
    const { id: cabinProductId } = await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'CABIN' } })
    const reservation = await cabinBookingOperations.createCabinBookingUserAttached({
        params: { userId, bookingProducts: [{ cabinProductId, quantity: 1 }] },
        data: { start: march(12), end: march(14), acceptedTerms: true, numberOfMembers: 0, numberOfNonMembers: 0 },
        session: mockSignedIn.session,
    })
    stored.set(`cabinBookingReservation:${userId}`, JSON.stringify({
        bookingId: reservation.id,
        secret: reservation.secret,
        totalPrice: reservation.totalPrice,
        expiresAt: reservation.transactionTimeout,
    }))
    return reservation
}

async function reserveAndStoreAsVisitor() {
    const { id: cabinProductId } = await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'CABIN' } })
    const reservation = await cabinBookingOperations.createCabinBookingNoUser({
        params: { bookingProducts: [{ cabinProductId, quantity: 1 }] },
        data: { start: march(12), end: march(14), acceptedTerms: true, ...visitorContact },
        session: mockSignedIn.session,
    })
    stored.set('cabinBookingReservation:guest', JSON.stringify({
        bookingId: reservation.id,
        secret: reservation.secret,
        totalPrice: reservation.totalPrice,
        expiresAt: reservation.transactionTimeout,
    }))
}

async function expectNoneHeld() {
    await until(() => stored.size === 0 && !page.text().includes(waitsForPayment))
    expect(stored.size).toBe(0)
    expect(page.text()).not.toContain(waitsForPayment)
    expect(days()).not.toEqual([])
}

async function reloadPage(given?: { availableBalance: number }) {
    await page.unmount()
    await openPage(given)
}

/** Refreshes the page, and waits for what it asks of a reservation it has stored. */
async function refreshPage(given?: { availableBalance: number }) {
    const { timesAnswered } = mockServer
    const asks = stored.size > 0
    await page.render(await pageAsRead(given))
    if (asks) await until(() => mockServer.timesAnswered > timesAnswered)
}

async function openPage(given?: { availableBalance: number }) {
    const sessionStorage = {
        length: 0,
        key: () => null,
        clear: () => stored.clear(),
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => { stored.set(key, value) },
        removeItem: (key: string) => { stored.delete(key) },
    }
    page = await mountedInFakeDocument(await pageAsRead(given), { sessionStorage })
    await until(() => !page.text().includes('Laster inn...'))
}

async function pageAsRead({ availableBalance } = { availableBalance: balance }) {
    const [cabinAvailability, pricePeriods, cabinProducts] = await Promise.all([
        cabinBookingOperations.readAvailability.internalCall({}),
        cabinPricePeriodOperations.readPublicPeriods.internalCall({}),
        cabinProductOperations.readActive.internalCall({}),
    ])
    return <PopUpProvider>
        <StateWrapper
            cabinAvailability={cabinAvailability}
            releaseUntil={march(30)}
            cabinProducts={cabinProducts}
            pricePeriods={pricePeriods}
            availableBalance={availableBalance}
        />
    </PopUpProvider>
}

async function chooseBedAndNights() {
    await page.typeIn(inputWith('value', 'BED'), 'BED')
    await chooseBeds('1')
    await chooseNights()
}

function chooseBeds(amount: string) {
    return page.typeIn(inputWith('name', `product-${bedProductId}`), amount)
}

async function chooseNights() {
    await pressDay('12')
    await pressDay('14')
}

/** With 12 to 14 chosen, the first press moves the end and the second the start. */
async function chooseOtherNights() {
    await pressDay('22')
    await pressDay('20')
    expect(chosenDays()).toEqual(['20', '21', '22'])
}

async function chooseOtherNightsAndBeRefused() {
    await chooseOtherNights()
    await (await pressWithCard()).over()
    expect(page.text()).toContain('Hytta er ikke tilgjengelig i den perioden.')
    await page.press('Lukk')
}

async function expectOtherNightsBooked() {
    expect(chosenDays()).toEqual(['20', '21', '22'])
    await bookAndPay()
    expect(await prisma.booking.findMany({ select: { start: true, end: true }, orderBy: { start: 'asc' } }))
        .toEqual([{ start: march(12), end: march(14) }, { start: march(20), end: march(22) }])
}

function pressDay(date: string) {
    const day = days().find(node => textOf(node) === date)
    const onMouseDown = day && propsOf(day).onMouseDown
    if (!isHandler(onMouseDown)) throw new Error(`No ${date} in the calendar.`)
    return act(() => Promise.resolve(onMouseDown()))
}

/** Opens the pop-up and submits it, and waits for what it sends. */
async function bookAndPay({ opening = 'Betal og book', meanwhile }: {
    opening?: string,
    meanwhile?: () => Promise<unknown>,
} = {}) {
    await page.press(opening)
    await submitPopUp(meanwhile)
}

async function submitPopUp(meanwhile?: () => Promise<unknown>) {
    const { over } = await submitForm()
    await meanwhile?.()
    await over()
}

/** Submits the pop-up and lets what it sends go on, until what is given back says it is over. */
async function submitForm() {
    const [form] = page.all('FORM')
    const { onSubmit } = propsOf(form)
    if (!isHandler(onSubmit)) throw new Error('The pop-up has no form to submit.')
    let sent: unknown
    await act(() => {
        sent = onSubmit({ preventDefault: () => undefined })
        return Promise.resolve()
    })
    return { over: () => act(async () => { await sent }) }
}

function wait(ms: number) {
    return act(() => jest.advanceTimersByTimeAsync(ms))
}

/** What waits until it is let go. */
function held() {
    let letGo: () => void = () => undefined
    const over = new Promise<void>(resolve => { letGo = resolve })
    return { over, letGo: () => letGo() }
}

/** Lets what the page has asked for come, for ten seconds at most by a clock that is not faked. */
async function until(reached: () => boolean) {
    const start = realNow()
    while (!reached()) {
        if (realNow() - start > 10_000) throw new Error('What was waited for did not come within ten seconds.')
        await act(() => new Promise(resolve => { setImmediate(resolve) }))
    }
}

function chosenDays() {
    return days().filter(day => String(propsOf(day).className).includes('primary')).map(textOf)
}

function days() {
    return page.all('DIV').filter(node => isHandler(propsOf(node).onMouseDown))
}

function numberOfBeds() {
    return propsOf(inputWith('name', `product-${bedProductId}`)).value
}

function paidBookings() {
    return prisma.booking.count({ where: { ledgerTransactions: { some: { state: 'SUCCEEDED' } } } })
}

function inputWith(prop: string, value: string) {
    const found = page.all('INPUT').find(input => propsOf(input)[prop] === value)
    if (!found) throw new Error(`No input with ${prop} "${value}".`)
    return found
}
