import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type React from 'react'
import type { ReactNode } from 'react'
import type { CabinBookingReservation } from '@/app/(omegaweb)/cabin/book/BookAndPay'
import type { ActionReturn } from '@/services/actionTypes'

type Submittable = { onSubmit: (event: { preventDefault: () => void }) => Promise<void> }

const mockReserve = jest.fn<() => Promise<ActionReturn<CabinBookingReservation>>>()
const mockPay = jest.fn<() => Promise<unknown>>()
let mockUseState: ((initial: unknown) => [unknown, (next: unknown) => void]) | undefined
let mockForms: Submittable[] = []

// A render on the server keeps no state between renders and no element, so the press is rendered by
// `renderedAsInPage`, whose `useState` stands in for React's while it renders, and the props of its form are taken
// as they are rendered, for the test to submit as a press of its button would. The pop-up shows what it holds, and
// the press is imported after the mocks, since an import at the top is run before them.
jest.mock('react', () => {
    const actual = jest.requireActual<typeof React>('react')
    return {
        ...actual,
        useState: (initial: unknown) => (mockUseState ? mockUseState(initial) : actual.useState(initial)),
    }
})
jest.mock('react/jsx-runtime', () => {
    const actual = jest.requireActual<typeof JsxRuntime>('react/jsx-runtime')
    return {
        ...actual,
        jsx: (...args: Parameters<typeof actual.jsx>) => actual.jsx(...mockTaking(args)),
        jsxs: (...args: Parameters<typeof actual.jsxs>) => actual.jsxs(...mockTaking(args)),
    }
})
jest.mock('react/jsx-dev-runtime', () => {
    const actual = jest.requireActual<typeof JsxDevRuntime>('react/jsx-dev-runtime')
    return { ...actual, jsxDEV: (...args: Parameters<typeof actual.jsxDEV>) => actual.jsxDEV(...mockTaking(args)) }
})
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/hooks/capabilities/useAllowed', () => ({
    __esModule: true,
    default: () => ({ payManually: { authorized: false } }),
}))
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: () => undefined }),
}))
jest.mock('../../src/app/_capabilities/cabin/booking/actions', () => ({
    createCabinBookingPaymentAction: () => mockPay(),
}))
const loading = import('@/app/(omegaweb)/cabin/book/BookAndPay')
let BookAndPay: Awaited<typeof loading>['default']

const reservation: CabinBookingReservation = {
    bookingId: 1,
    secret: 'hemmelig',
    totalPrice: 500_00,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
}

beforeAll(async () => {
    BookAndPay = (await loading).default
})

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })
    mockReserve.mockReset()
    mockPay.mockReset()
    mockReserve.mockResolvedValue({ success: true, data: reservation })
})

afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
})

describe('the cabin\'s "Betal og book"', () => {
    test('pressed twice before a render sends one reservation and one payment', async () => {
        mockPay.mockReturnValue(new Promise(() => undefined))
        const { press } = paidFromTheBalance()

        void press()
        void press()
        await settled()

        expect(mockReserve).toHaveBeenCalledTimes(1)
        expect(mockPay).toHaveBeenCalledTimes(1)
    })

    test('pressed again while its check mark shows sends nothing', async () => {
        mockPay.mockResolvedValue({ success: true, data: { payment: null } })
        const { press } = paidFromTheBalance()

        await press()
        void press()
        await settled()

        expect(mockReserve).toHaveBeenCalledTimes(1)
        expect(mockPay).toHaveBeenCalledTimes(1)
    })

    test('pressed again after its payment was refused sends another', async () => {
        mockPay.mockResolvedValue({ success: false, error: [{ message: 'Betalingsmetode må oppgis.' }] })
        const { press } = paidFromTheBalance()

        await press()
        await press()

        expect(mockReserve).toHaveBeenCalledTimes(2)
        expect(mockPay).toHaveBeenCalledTimes(2)
    })

    test('says something went wrong when its payment is cut off', async () => {
        mockPay.mockRejectedValue(new TypeError('Failed to fetch'))
        const { press, markup } = paidFromTheBalance()

        await press()

        expect(markup()).toContain('En ukjent feil har oppstått')
    })
})

/** The pop-up of a user whose balance pays the whole stay, so no card or manual field is shown. */
function paidFromTheBalance() {
    const page = renderedAsInPage(() => (
        <BookAndPay
            funds={reservation.totalPrice}
            availableBalance={1000_00}
            availablePaymentMethods={['STRIPE', 'MANUAL']}
            paidById={1}
            getReservation={mockReserve}
            onReservationCreated={() => undefined}
            onBooked={() => undefined}
        >
            {null}
        </BookAndPay>
    ))
    const form = mockForms[0]
    if (!form) throw new Error('The pop-up has no form to submit.')
    return {
        press: () => form.onSubmit({ preventDefault: () => undefined }),
        markup: page.markup,
    }
}

async function settled() {
    await new Promise(resolve => setImmediate(resolve))
}

/**
 * The element as a page renders it: its state is kept between renders, and a render that sets it is rendered
 * again before it is taken as shown.
 */
function renderedAsInPage(element: () => ReactNode) {
    const states = new Map<number, unknown>()
    let hook = 0
    let stale = true
    let shown = ''
    render()
    return {
        markup: () => {
            render()
            return shown
        },
    }

    function render() {
        while (stale) {
            stale = false
            hook = 0
            mockForms = []
            mockUseState = useKeptState
            shown = renderToStaticMarkup(element())
            mockUseState = undefined
        }
    }

    function useKeptState(initial: unknown): [unknown, (next: unknown) => void] {
        const at = hook++
        if (!states.has(at)) states.set(at, initial)
        return [states.get(at), update => {
            states.set(at, isUpdater(update) ? update(states.get(at)) : update)
            stale = true
        }]
    }
}

/** An update given as a function, which React calls with the state before it. */
function isUpdater(value: unknown): value is (previous: unknown) => unknown {
    return typeof value === 'function'
}

function mockTaking<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && isSubmittable(props)) mockForms.push(props)
    return args
}

function isSubmittable(props: unknown): props is Submittable {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}
