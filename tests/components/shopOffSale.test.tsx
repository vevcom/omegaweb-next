import { Session } from '@/auth/session/Session'
import { Require } from '@/auth/authorizer/Require'
import { prisma } from '@/prisma-pn-client-instance'
import { shopOperations } from '@/services/shop/shop/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { ExtendedShop, ShopPageProduct } from '@/services/shop/shop/types'

let mockSession: AnySession = Session.empty()

// The session is read from a provider a page has, so it is given by a mock, and each product card is its name
// alone. The shop is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/app/(omegaweb)/shop/[shop]/ProductCard', () => ({
    __esModule: true,
    default: ({ product }: { product: ShopPageProduct }) => <i>{product.name}</i>,
}))
const loading = import('@/app/(omegaweb)/shop/[shop]/ShopUI')
let ShopUI: Awaited<typeof loading>['default']
let someOnSale: ExtendedShop
let noneOnSale: ExtendedShop

const editor = Session.fromJsObject({ user: null, permissions: ['SHOP_ADMIN'], memberships: [] })
const purchase = Require.nothing().auth(Session.empty()).toJsObject()

beforeAll(async () => {
    ShopUI = (await loading).default
    someOnSale = await shopOf([['Cola', true], ['Fanta', false], ['Solo', true]])
    noneOnSale = await shopOf([['Pepsi', false], ['Urge', false]])
})

describe('the products taken off sale', () => {
    test('are shown after those on sale to one who may edit the products', () => {
        mockSession = editor
        expect(cardsOf(someOnSale)).toEqual(['Cola', 'Solo', 'Fanta'])
    })

    test('are not shown to one who may not', () => {
        mockSession = Session.empty()
        expect(cardsOf(someOnSale)).toEqual(['Cola', 'Solo'])
    })

    test('with none on sale, are the shelf of one who may edit, and the empty shelf of one who may not', () => {
        mockSession = editor
        expect(cardsOf(noneOnSale)).toEqual(['Pepsi', 'Urge'])

        mockSession = Session.empty()
        expect(cardsOf(noneOnSale)).toEqual([])
        expect(renderToStaticMarkup(<ShopUI shop={noneOnSale} userId={null} productImages={{}} allowed={{ purchase }} />))
            .toContain('Butikken har ingen varer ennå.')
    })
})

function cardsOf(shop: ExtendedShop) {
    const markup = renderToStaticMarkup(<ShopUI shop={shop} userId={null} productImages={{}} allowed={{ purchase }} />)
    return markup.split('<i>').slice(1).map(card => card.slice(0, card.indexOf('</i>')))
}

async function shopOf(products: [name: string, active: boolean][]) {
    const { id: shopId } = await prisma.shop.create({
        data: {
            name: `Butikk av ${products.map(([name]) => name).join(', ')}`,
            visibilityRegular: { create: {} },
            visibilityAdmin: { create: { requirements: { create: {} } } },
        },
    })
    for (const [name, active] of products) {
        const product = await prisma.product.create({ data: { name, image: { create: {} } } })
        await prisma.shopProduct.create({ data: { shopId, productId: product.id, price: 15_00, active } })
    }
    return shopOperations.read({ params: { shopId }, bypassAuth: true })
}
