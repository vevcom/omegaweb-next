import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { productOperations } from '@/services/shop/product/operations'
import { shopOperations } from '@/services/shop/shop/operations'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { activeMembersOf, testSession } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { SessionMaybeUser } from '@/auth/session/Session'

const notShopAdmin = "Du trenger tillatelse 'SHOP_ADMIN' for å få tilgang"
const soldElsewhere = 'Produktet selges også i andre butikker, så det endres fra produktkatalogen.'

type Caller = 'SHOP_ADMIN' | 'the shop\'s admin level' | 'the shop\'s regular level' | 'nobody'
type Sellers = 'no shop' | 'the shop alone' | 'several shops'

const callers: Caller[] = ['SHOP_ADMIN', 'the shop\'s admin level', 'the shop\'s regular level', 'nobody']
const sellerCases: Sellers[] = ['no shop', 'the shop alone', 'several shops']

/** Who may change a product, by where it is sold: the catalogue always, the shop's admins only when it sells it alone. */
const mayChange = (caller: Caller, sellers: Sellers) => caller === 'SHOP_ADMIN'
    || (caller === 'the shop\'s admin level' && sellers === 'the shop alone')

let order: number
let adminGroupId: number
let regularGroupId: number
let shopId: number
let shopVisibility: DoubleLevelVisibilityMatrix
const products = new Map<Sellers, { id: number, imageId: number }>()

beforeAll(async () => {
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    const createGroup = async (name: string) => (await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name, shortName: name } } },
    })).id
    adminGroupId = await createGroup('produktregel-admin')
    regularGroupId = await createGroup('produktregel-vanlig')
    const otherAdminGroupId = await createGroup('produktregel-annen')

    const createShop = async (name: string, admins: number, regulars: number) => (await prisma.shop.create({
        data: {
            name,
            visibilityAdmin: {
                create: { requirements: { create: { conditions: { create: activeMembersOf(admins) } } } },
            },
            visibilityRegular: {
                create: { requirements: { create: { conditions: { create: activeMembersOf(regulars) } } } },
            },
        },
    })).id
    shopId = await createShop('Produktregelbutikk', adminGroupId, regularGroupId)
    const otherShopId = await createShop('Annen produktregelbutikk', otherAdminGroupId, otherAdminGroupId)
    shopVisibility = await shopOperations.visibility.internal.readDoubleLevelMatrix.internalCall({
        params: { shopId },
        prisma,
    })

    const createProduct = async (sellers: Sellers, shopIds: number[]) => {
        const product = await prisma.product.create({ data: { name: `Regelvare ${sellers}`, image: { create: {} } } })
        await prisma.shopProduct.createMany({
            data: shopIds.map(sellerId => ({ shopId: sellerId, productId: product.id, price: 10_00 })),
        })
        products.set(sellers, { id: product.id, imageId: product.imageId })
    }
    await createProduct('no shop', [])
    await createProduct('the shop alone', [shopId])
    await createProduct('several shops', [shopId, otherShopId])
})

function sessionOf(caller: Caller): SessionMaybeUser {
    const membership = (groupId: number) => [{ groupId, order, active: true, admin: false }]
    const sessions: Record<Caller, () => SessionMaybeUser> = {
        SHOP_ADMIN: () => testSession({ permissions: ['SHOP_ADMIN'] }),
        'the shop\'s admin level': () => testSession({ memberships: membership(adminGroupId) }),
        'the shop\'s regular level': () => testSession({ memberships: membership(regularGroupId) }),
        nobody: () => Session.empty(),
    }
    return sessions[caller]()
}

function productOf(sellers: Sellers) {
    const product = products.get(sellers)
    if (!product) throw new Error(`No product sold in ${sellers}`)
    return product
}

describe('who may change a product, on the server\'s facts', () => {
    const cases = callers.flatMap(caller => sellerCases.map((sellers): [Caller, Sellers] => [caller, sellers]))

    test.each(cases)('%s, a product sold in %s: its name and description', async (caller, sellers) => {
        const product = productOf(sellers)
        const update = productOperations.update({
            params: { productId: product.id },
            data: { name: `Endret ${sellers}`, description: caller },
            session: sessionOf(caller),
        })
        await expectAnswer(update, caller, sellers)
    })

    test.each(cases)('%s, a product sold in %s: its photo', async (caller, sellers) => {
        const product = productOf(sellers)
        const updateImage = productOperations.updateCmsImage({
            implementationParams: { productId: product.id },
            params: { cmsImageId: product.imageId },
            data: { name: `bilde-${caller}-${sellers}` },
            session: sessionOf(caller),
        })
        await expectAnswer(updateImage, caller, sellers)
    })

    test.each(cases)('%s, a product sold in %s: an upload of its photo', async (caller, sellers) => {
        const upload = productOperations.uploadImage({
            params: { productId: productOf(sellers).id },
            data: {
                imageAlt: 'Vare',
                imageFile: new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'vare.svg', { type: 'image/svg+xml' }),
            },
            session: sessionOf(caller),
        })
        await expectAnswer(upload, caller, sellers)
    })
})

describe('who may change a product, on the shop page\'s facts', () => {
    test.each(callers)('%s, a product the shop sells alone, and one other shops sell too', caller => {
        const decide = (sold: boolean) => ({
            update: productCapabilities.update.authorizer
                .data({ visibility: shopVisibility, soldElsewhere: sold })
                .auth(sessionOf(caller)).authorized,
            photo: productCapabilities.updateCmsImage.authorizer
                .data({ visibility: shopVisibility, soldElsewhere: sold, linkedImageCollection: null })
                .auth(sessionOf(caller)).authorized,
        })

        const alone = mayChange(caller, 'the shop alone')
        expect(decide(false)).toEqual({ update: alone, photo: alone })
        const elsewhere = mayChange(caller, 'several shops')
        expect(decide(true)).toEqual({ update: elsewhere, photo: elsewhere })
    })
})

async function expectAnswer(call: Promise<unknown>, caller: Caller, sellers: Sellers) {
    if (mayChange(caller, sellers)) {
        await expect(call).resolves.toBeDefined()
        return
    }
    const message = sellers === 'several shops' ? `${notShopAdmin} eller ${soldElsewhere}` : notShopAdmin
    await expect(call).rejects.toMatchObject({ errors: [{ message }] })
}
