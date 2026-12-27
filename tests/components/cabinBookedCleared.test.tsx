import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { testSession } from 'tests/utils'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import PopUpProvider from '@/contexts/PopUp'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { userOperations } from '@/services/users/operations'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { AnySession } from '@/auth/session/Session'
import type StateWrapperComponent from '@/app/(omegaweb)/cabin/book/StateWrapper'

const march = (date: number) => new Date(Date.UTC(2026, 2, date))
const balance = 10_000_00

const mockSignedIn: { session: AnySession } = { session: testSession({}) }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/cabin/book')
const mockRefresh = jest.fn()

// The session, the router and the domain are read from providers a page has. The page is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSignedIn.session }),
}))
jest.mock('../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedIn.session) },
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({ refresh: mockRefresh }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
const loading = import('@/app/(omegaweb)/cabin/book/StateWrapper')
let StateWrapper: typeof StateWrapperComponent

let bedProductId: number
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeAll(async () => {
    StateWrapper = (await loading).default
    const user = await userOperations.create.internalCall({
        data: {
            email: 'cabin-cleared@omega.ntnu.no',
            firstname: 'Test',
            lastname: 'Testesen',
            username: 'cabin-cleared',
            emailVerified: new Date().toISOString(),
        },
    })
    mockSignedIn.session = testSession({ user, permissions: ['CABIN_USE', 'LEDGER_USE'] })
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

    test('that was refused, keeps the days and the bed', async () => {
        await chooseBedAndNights()
        await prisma.booking.create({
            data: {
                type: 'CABIN',
                start: march(12),
                end: march(14),
                numberOfMembers: 0,
                numberOfNonMembers: 0,
                totalPrice: 0,
                secret: 'another',
            },
        })

        await bookAndPay()
        expect(page.text()).toContain('Hytta er ikke tilgjengelig i den perioden.')
        await page.press('Lukk')

        expect(chosenDays()).toEqual(['12', '13', '14'])
        expect(numberOfBeds()).toBe(1)
        expect(await paidBookings()).toBe(0)
    })
})

async function openPage() {
    const [cabinAvailability, pricePeriods, cabinProducts] = await Promise.all([
        cabinBookingOperations.readAvailability.internalCall({}),
        cabinPricePeriodOperations.readPublicPeriods.internalCall({}),
        cabinProductOperations.readActive.internalCall({}),
    ])
    page = await mountedInFakeDocument(<PopUpProvider>
        <StateWrapper
            cabinAvailability={cabinAvailability}
            releaseUntil={march(30)}
            cabinProducts={cabinProducts}
            pricePeriods={pricePeriods}
            availableBalance={balance}
        />
    </PopUpProvider>)
}

async function chooseBedAndNights() {
    await page.typeIn(inputWith('value', 'BED'), 'BED')
    await page.typeIn(inputWith('name', `product-${bedProductId}`), '1')
    await chooseNights()
}

async function chooseNights() {
    await pressDay('12')
    await pressDay('14')
}

function pressDay(date: string) {
    const day = days().find(node => textOf(node) === date)
    const onMouseDown = day && propsOf(day).onMouseDown
    if (!isHandler(onMouseDown)) throw new Error(`No ${date} in the calendar.`)
    return act(() => Promise.resolve(onMouseDown()))
}

/** Opens the pop-up and submits it, and waits for what it sends. */
async function bookAndPay({ meanwhile }: { meanwhile?: () => Promise<unknown> } = {}) {
    await page.press('Betal og book')
    const [form] = page.all('FORM')
    const { onSubmit } = propsOf(form)
    if (!isHandler(onSubmit)) throw new Error('The pop-up has no form to submit.')
    let sent: unknown
    await act(() => {
        sent = onSubmit({ preventDefault: () => undefined })
        return Promise.resolve()
    })
    await meanwhile?.()
    await act(async () => {
        await sent
    })
}

function wait(ms: number) {
    return act(() => jest.advanceTimersByTimeAsync(ms))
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

function isHandler(value: unknown): value is (event?: unknown) => unknown {
    return typeof value === 'function'
}
