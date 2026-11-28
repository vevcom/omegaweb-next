import { Session } from '@/auth/session/Session'
import { Require } from '@/auth/authorizer/Require'
import { prisma } from '@/prisma-pn-client-instance'
import { shopOperations } from '@/services/shop/shop/operations'
import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type React from 'react'
import type { ReactNode } from 'react'
import type { ExtendedShop } from '@/services/shop/shop/types'

type Card = { onAdd: () => void }
type Pressable = { onClick: () => unknown, disabled?: boolean, children?: ReactNode }

const mockCreatePurchase = jest.fn<(...args: unknown[]) => Promise<unknown>>()
let mockUseState: ((initial: unknown) => [unknown, (next: unknown) => void]) | undefined
let mockCards: Card[] = []
let mockButtons: Pressable[] = []

// A render on the server keeps no state between renders and no element, so the shop is rendered by
// `renderedAsInPage`, whose `useState` stands in for React's while it renders, and the props of each product
// card and button are taken as they are rendered, for the test to press as a user would. The shop is imported
// after the mocks, since an import at the top is run before them.
jest.mock('react', () => {
    const actual = jest.requireActual<typeof React>('react')
    return {
        ...actual,
        useState: (initial: unknown) => (mockUseState ? mockUseState(initial) : actual.useState(initial)),
    }
})
jest.mock('../../src/app/_capabilities/shop/purchase/actions', () => ({
    createPurchaseAction: (...args: unknown[]) => mockCreatePurchase(...args),
}))
jest.mock('../../src/app/(omegaweb)/shop/[shop]/ProductCard', () => ({
    __esModule: true,
    default: (props: Card) => {
        mockCards.push(props)
        return null
    },
}))
jest.mock('../../src/app/_components/UI/Button', () => ({
    __esModule: true,
    default: (props: Pressable) => {
        mockButtons.push(props)
        return null
    },
}))
// The products taken off sale stand in a gate that reads the session, which no page provides here.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: true }),
}))
const loading = import('@/app/(omegaweb)/shop/[shop]/ShopUI')
let ShopUI: Awaited<typeof loading>['default']
let shop: ExtendedShop

const allowed = Require.nothing().auth(Session.empty()).toJsObject()

beforeAll(async () => {
    ShopUI = (await loading).default
    const { id: shopId } = await prisma.shop.create({
        data: {
            name: 'Trykkbutikk',
            visibilityRegular: { create: {} },
            visibilityAdmin: { create: { requirements: { create: {} } } },
        },
    })
    const product = await prisma.product.create({ data: { name: 'Trykkbrus', image: { create: {} } } })
    await prisma.shopProduct.create({ data: { shopId, productId: product.id, price: 15_00, active: true } })
    shop = await shopOperations.read({ params: { shopId }, bypassAuth: true })
})

beforeEach(() => {
    mockCreatePurchase.mockReset()
})

describe('the shop\'s "Kjøp"', () => {
    test('pressed twice before a render sends one purchase', () => {
        mockCreatePurchase.mockReturnValue(new Promise(() => undefined))
        const buy = buyButtonOfAFilledCart()

        void buy.onClick()
        void buy.onClick()

        expect(mockCreatePurchase).toHaveBeenCalledTimes(1)
    })

    test('pressed again after its purchase was answered sends another', async () => {
        mockCreatePurchase.mockResolvedValue({ success: false })
        const buy = buyButtonOfAFilledCart()

        await buy.onClick()
        void buy.onClick()

        expect(mockCreatePurchase).toHaveBeenCalledTimes(2)
    })
})

describe('the key a purchase is sent with', () => {
    test('is the same when "Kjøp" is pressed again after an answer that never came, with the cart unchanged', async () => {
        mockCreatePurchase.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue({ success: false })
        const buy = buyButtonOfAFilledCart()

        await buy.onClick()
        await buy.onClick()

        const [first, second] = keysSent()
        expect(second).toBe(first)
    })

    test('is new for a changed cart, and for the same cart once a purchase has gone through', async () => {
        mockCreatePurchase
            .mockRejectedValueOnce(new Error('Failed to fetch'))
            .mockResolvedValue({ success: true, data: { remainingBalance: 0, productList: [] } })
        const page = renderedAsInPage(() => (
            <ShopUI shop={shop} userId={1} productImages={{}} allowed={{ purchase: allowed }} />
        ))
        page.press(() => mockCards[0].onAdd())
        await buyButton().onClick()
        page.press(() => mockCards[0].onAdd())
        await buyButton().onClick()
        page.press(() => mockCards[0].onAdd())
        page.press(() => mockCards[0].onAdd())
        await buyButton().onClick()

        const keys = keysSent()
        expect(keys).toHaveLength(3)
        expect(new Set(keys).size).toBe(3)
        expect(mockCreatePurchase.mock.calls.map(([, sent]) => sent)).toMatchObject([
            { data: { products: [{ quantity: 1 }] } },
            { data: { products: [{ quantity: 2 }] } },
            { data: { products: [{ quantity: 2 }] } },
        ])
    })
})

function keysSent() {
    return mockCreatePurchase.mock.calls.map(([, sent]) => (
        typeof sent === 'object' && sent !== null && 'retryKey' in sent ? sent.retryKey : undefined
    ))
}

function buyButton() {
    const buy = mockButtons.find(button => button.children === 'Kjøp')
    if (!buy || buy.disabled) throw new Error('The cart has no "Kjøp" to press.')
    return buy
}

function buyButtonOfAFilledCart() {
    const page = renderedAsInPage(() => (
        <ShopUI shop={shop} userId={1} productImages={{}} allowed={{ purchase: allowed }} />
    ))
    page.press(() => mockCards[0].onAdd())
    const buy = mockButtons.find(button => button.children === 'Kjøp')
    if (!buy || buy.disabled) throw new Error('The cart has no "Kjøp" to press.')
    return buy
}

/**
 * The element as a page renders it: its state is kept between renders, and a render that sets it is rendered
 * again before it is taken as shown.
 */
function renderedAsInPage(element: () => ReactNode) {
    const states = new Map<number, unknown>()
    let hook = 0
    let stale = true
    render()
    return { press: (event: () => void) => {
        event()
        render()
    } }

    function render() {
        while (stale) {
            stale = false
            hook = 0
            mockCards = []
            mockButtons = []
            mockUseState = useKeptState
            renderToStaticMarkup(element())
            mockUseState = undefined
        }
    }

    function useKeptState(initial: unknown): [unknown, (next: unknown) => void] {
        const at = hook++
        // A function is called for the state it starts as, as React does.
        if (!states.has(at)) states.set(at, isUpdater(initial) ? initial(undefined) : initial)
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
