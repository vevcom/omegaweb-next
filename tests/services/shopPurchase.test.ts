import { Session } from '@/auth/session/Session'
import { GET } from '@/app/api/v1/products/route'
import { POST } from '@/app/api/v1/purchases/route'
import { ParseError, Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { purchaseOperations } from '@/services/shop/purchase/operations'
import { ledgerAccountOperations } from '@/services/ledger/accounts/operations'
import { ledgerMovementOperations } from '@/services/ledger/movements/operations'
import { productOperations } from '@/services/shop/product/operations'
import { apiKeyOperations } from '@/services/apiKeys/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { createTestUser } from 'tests/users'
import { activeMembersOf } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'

const STARTING_BALANCE = 100_00
const SODA_PRICE = 15_00
const CHOCOLATE_PRICE = 20_00

/** The session of the kiosk that charges the card. */
const kioskSession = Session.fromJsObject({ user: null, permissions: ['PURCHASE_ADMIN'], memberships: [] })

let shopId: number
let shopAccountId: number
let sodaId: number
let chocolateId: number
let notForSaleId: number
/** Its active members pass the shop's regular level, so they may shop. */
let shoppersGroupId: number

beforeAll(async () => {
    const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    shoppersGroupId = (await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: 'purchase-shoppers', shortName: 'purchase-shoppers' } },
        },
    })).id

    const shopAccount = await prisma.ledgerAccount.create({ data: { type: 'GROUP', name: 'Testbutikk' } })
    shopAccountId = shopAccount.id
    shopId = (await prisma.shop.create({
        data: {
            name: 'Testbutikk',
            ledgerAccount: { connect: { id: shopAccount.id } },
            visibilityRegular: {
                create: {
                    requirements: {
                        create: { conditions: { create: activeMembersOf(shoppersGroupId) } },
                    },
                },
            },
            visibilityAdmin: { create: { requirements: { create: {} } } },
        },
    })).id

    const createProduct = async (name: string, price: number, active = true) => {
        const product = await prisma.product.create({ data: { name, image: { create: {} } } })
        await prisma.shopProduct.create({ data: { shopId, productId: product.id, price, active } })
        return product.id
    }
    sodaId = await createProduct('Testbrus', SODA_PRICE)
    chocolateId = await createProduct('Testsjokolade', CHOCOLATE_PRICE)
    notForSaleId = await createProduct('Utgått testvare', 5_00, false)
})

/** A user with a student card and money on their account, allowed to shop unless told otherwise. */
async function createBuyer(username: string, { mayShop = true } = {}) {
    const user = await createTestUser(username)
    const studentCard = `card-${username}`
    await prisma.user.update({ where: { id: user.id }, data: { studentCard } })

    if (mayShop) {
        const { order } = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
        await prisma.membership.create({
            data: { groupId: shoppersGroupId, userId: user.id, order, admin: false, active: true },
        })
    }

    const account = await ledgerAccountOperations.read.internalCall({ params: { userId: user.id } })
    await ledgerMovementOperations.createDeposit.internalCall({
        params: { ledgerAccountId: account.id },
        data: { provider: 'MANUAL', funds: STARTING_BALANCE, manualFees: 0 },
    })

    return { studentCard, accountId: account.id, userId: user.id }
}

const balanceOf = async (ledgerAccountId: number) => (await ledgerAccountOperations.calculateBalance.internalCall({
    params: { ledgerAccountId },
})).amount

const countPurchases = () => prisma.purchase.count({ where: { shopId } })

const buy = (studentCard: string, products: { id: number, quantity: number }[], session = kioskSession) =>
    purchaseOperations.createByStudentCard({
        data: { shopId, studentCard, products },
        session,
    })

describe('buying with a student card', () => {
    test('moves the price of the purchase from the buyer to the shop', async () => {
        const buyer = await createBuyer('purchaseone')
        const shopBalanceBefore = await balanceOf(shopAccountId)
        const purchasesBefore = await countPurchases()

        const result = await buy(buyer.studentCard, [
            { id: sodaId, quantity: 2 },
            { id: chocolateId, quantity: 1 },
        ])

        const total = 2 * SODA_PRICE + CHOCOLATE_PRICE
        expect(result.remainingBalance).toBe(STARTING_BALANCE - total)
        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE - total)
        expect(await balanceOf(shopAccountId)).toBe(shopBalanceBefore + total)
        expect(await countPurchases()).toBe(purchasesBefore + 1)
    })

    test('a purchase the buyer cannot afford is refused and leaves nothing behind', async () => {
        const buyer = await createBuyer('purchasetwo')
        const shopBalanceBefore = await balanceOf(shopAccountId)
        const purchasesBefore = await countPurchases()

        await expect(buy(buyer.studentCard, [{ id: chocolateId, quantity: 6 }]))
            .rejects.toThrow(new Smorekopp('INSUFFICIENT FUNDS'))

        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE)
        expect(await balanceOf(shopAccountId)).toBe(shopBalanceBefore)
        expect(await countPurchases()).toBe(purchasesBefore)
    })

    test('the buyer can spend exactly what they have', async () => {
        const buyer = await createBuyer('purchasethree')

        const result = await buy(buyer.studentCard, [{ id: chocolateId, quantity: 5 }])

        expect(result.remainingBalance).toBe(0)
        await expect(buy(buyer.studentCard, [{ id: sodaId, quantity: 1 }]))
            .rejects.toThrow(new Smorekopp('INSUFFICIENT FUNDS'))
        expect(await balanceOf(buyer.accountId)).toBe(0)
    })

    test('a product the shop does not sell is refused', async () => {
        const buyer = await createBuyer('purchasefour')
        const purchasesBefore = await countPurchases()

        await expect(buy(buyer.studentCard, [{ id: notForSaleId, quantity: 1 }]))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))

        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE)
        expect(await countPurchases()).toBe(purchasesBefore)
    })

    test('a frozen buyer account is refused as frozen', async () => {
        const buyer = await createBuyer('purchasefrozen')
        await prisma.ledgerAccount.update({ where: { id: buyer.accountId }, data: { frozen: true } })

        await expect(buy(buyer.studentCard, [{ id: sodaId, quantity: 1 }]))
            .rejects.toThrow(new Smorekopp('ACCOUNT FROZEN'))

        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE)
    })

    test('the same product twice is refused before anything is charged', async () => {
        const buyer = await createBuyer('purchaseduplicate')

        await expect(buy(buyer.studentCard, [{ id: sodaId, quantity: 1 }, { id: sodaId, quantity: 1 }]))
            .rejects.toThrow(new Smorekopp('BAD DATA'))

        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE)
    })

    test('ids no shop or product can have are refused in the body', async () => {
        const buyer = await createBuyer('purchaseidtoolarge')
        const line = { id: sodaId, quantity: 1 }
        for (const data of [
            { shopId: 2 ** 31, products: [line] },
            { shopId, products: [{ ...line, id: 2 ** 31 }] },
        ]) {
            await expect(purchaseOperations.createByStudentCard({
                data: { ...data, studentCard: buyer.studentCard },
                session: kioskSession,
            })).rejects.toBeInstanceOf(ParseError)
        }
    })

    test('the owner of the card must be allowed to shop', async () => {
        const buyer = await createBuyer('purchasefive', { mayShop: false })
        const purchasesBefore = await countPurchases()

        await expect(buy(buyer.studentCard, [{ id: sodaId, quantity: 1 }])).rejects.toThrow(Smorekopp)

        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE)
        expect(await countPurchases()).toBe(purchasesBefore)
    })

    test('only a session with PURCHASE_ADMIN may charge a card', async () => {
        const buyer = await createBuyer('purchasesix')
        const purchasesBefore = await countPurchases()
        const notTheKiosk = Session.fromJsObject({ user: null, permissions: ['PURCHASE_USE'], memberships: [] })

        await expect(buy(buyer.studentCard, [{ id: sodaId, quantity: 1 }], notTheKiosk)).rejects.toThrow(Smorekopp)

        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE)
        expect(await countPurchases()).toBe(purchasesBefore)
    })
})

describe('a purchase sent again', () => {
    const buyOnThePage = async (userId: number, products: { id: number, quantity: number }[], retryKey: string) =>
        purchaseOperations.create<'UNSAFE'>({
            params: { userId },
            data: { shopId, products },
            session: await sessionOfUser(userId),
            retryKey,
        })

    test('with the same key is charged once, and answered with the first receipt', async () => {
        const buyer = await createBuyer('purchaseagain')
        const purchasesBefore = await countPurchases()

        const first = await buyOnThePage(buyer.userId, [{ id: sodaId, quantity: 2 }], keyOf('again'))
        const second = await buyOnThePage(buyer.userId, [{ id: sodaId, quantity: 2 }], keyOf('again'))

        expect(second).toEqual(first)
        expect(first.remainingBalance).toBe(STARTING_BALANCE - 2 * SODA_PRICE)
        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE - 2 * SODA_PRICE)
        expect(await countPurchases()).toBe(purchasesBefore + 1)
    })

    test('twice at once with the same key is charged once', async () => {
        const buyer = await createBuyer('purchaseatonce')
        const purchasesBefore = await countPurchases()

        const [first, second] = await Promise.all([
            buyOnThePage(buyer.userId, [{ id: chocolateId, quantity: 1 }], keyOf('at-once')),
            buyOnThePage(buyer.userId, [{ id: chocolateId, quantity: 1 }], keyOf('at-once')),
        ])

        expect(second).toEqual(first)
        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE - CHOCOLATE_PRICE)
        expect(await countPurchases()).toBe(purchasesBefore + 1)
    })

    test('with the same key and another cart is refused as a duplicate, and nothing more is charged', async () => {
        const buyer = await createBuyer('purchaseothercart')
        await buyOnThePage(buyer.userId, [{ id: sodaId, quantity: 1 }], keyOf('other-cart'))

        await expect(buyOnThePage(buyer.userId, [{ id: chocolateId, quantity: 1 }], keyOf('other-cart')))
            .rejects.toThrow(new Smorekopp('DUPLICATE'))
        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE - SODA_PRICE)
    })

    test('after a refusal for too little money buys once the balance covers it', async () => {
        const buyer = await createBuyer('purchasetopup')
        const cart = [{ id: chocolateId, quantity: 6 }]

        await expect(buyOnThePage(buyer.userId, cart, keyOf('top-up')))
            .rejects.toThrow(new Smorekopp('INSUFFICIENT FUNDS'))
        await ledgerMovementOperations.createDeposit.internalCall({
            params: { ledgerAccountId: buyer.accountId },
            data: { provider: 'MANUAL', funds: STARTING_BALANCE, manualFees: 0 },
        })
        await buyOnThePage(buyer.userId, cart, keyOf('top-up'))
        await buyOnThePage(buyer.userId, cart, keyOf('top-up'))

        expect(await balanceOf(buyer.accountId)).toBe(2 * STARTING_BALANCE - 6 * CHOCOLATE_PRICE)
    })

    test('is refused to a buyer who may no longer shop there, though the first went through', async () => {
        const buyer = await createBuyer('purchaselostaccess')
        await buyOnThePage(buyer.userId, [{ id: sodaId, quantity: 1 }], keyOf('lost-access'))
        await prisma.membership.updateMany({
            where: { userId: buyer.userId, groupId: shoppersGroupId },
            data: { active: false },
        })

        await expect(buyOnThePage(buyer.userId, [{ id: sodaId, quantity: 1 }], keyOf('lost-access')))
            .rejects.toThrow(Smorekopp)
        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE - SODA_PRICE)
    })

    test('by the kiosk with the same Idempotency-Key is charged once, and with another cart is refused', async () => {
        const buyer = await createBuyer('purchasekiosk')
        const authorization = await createKioskKey('Kiosken i kjelleren')
        const purchasesBefore = await countPurchases()
        const post = (products: { id: number, quantity: number }[], key?: string) => POST(new Request(
            'https://omega.ntnu.no/api/v1/purchases',
            {
                method: 'POST',
                body: JSON.stringify({ shopId, studentCard: buyer.studentCard, products }),
                headers: { authorization, ...(key ? { 'idempotency-key': key } : {}) },
            },
        ))

        const first = await post([{ id: sodaId, quantity: 1 }], keyOf('kiosk'))
        const second = await post([{ id: sodaId, quantity: 1 }], keyOf('kiosk'))
        expect(second.status).toBe(200)
        expect(await second.text()).toBe(await first.text())
        expect(await countPurchases()).toBe(purchasesBefore + 1)

        expect((await post([{ id: sodaId, quantity: 2 }], keyOf('kiosk'))).status).toBe(409)
        await post([{ id: sodaId, quantity: 1 }])
        await post([{ id: sodaId, quantity: 1 }])
        expect(await countPurchases()).toBe(purchasesBefore + 3)
        expect(await balanceOf(buyer.accountId)).toBe(STARTING_BALANCE - 3 * SODA_PRICE)
    })
})

describe('reading a product by barcode', () => {
    test('includes its image, so the kiosk can show it', async () => {
        const barcode = 'purchase-barcode'
        await prisma.product.update({ where: { id: sodaId }, data: { barcode } })

        const product = await productOperations.readByBarCode({
            params: { shopId, barcode },
            session: kioskSession,
        })

        expect(product.price).toBe(SODA_PRICE)
        expect(product.image.id).toBe(product.imageId)
        expect(product.image).toHaveProperty('image')
    })

    test('is refused as bad parameters at an id no shop can have, before the database is asked', async () => {
        const barcode = 'purchase-barcode-of-no-shop'
        await prisma.product.update({ where: { id: chocolateId }, data: { barcode } })
        const authorization = await createKioskKey('Kiosken på loftet')
        const answerOf = async (id: string) => {
            const response = await GET(new Request(
                `https://omega.ntnu.no/api/v1/products?barcode=${barcode}&shopId=${id}`, { headers: { authorization } },
            ))
            const body: unknown = await response.json()
            return { status: response.status, body }
        }

        for (const id of [
            '2147483648', '99999999999999999999', '-1', '0', '1.5', '12abc', '1e3', '0x10', '%2012', `0${shopId}`,
        ]) {
            expect(await answerOf(id)).toMatchObject({
                status: 400, body: { errorCode: 'BAD PARAMETERS', errors: [{ path: ['shopId'] }] },
            })
        }
        expect(await answerOf('2147483647')).toMatchObject({ status: 404, body: { errorCode: 'NOT FOUND' } })
        expect(await answerOf(String(shopId))).toMatchObject({ status: 200, body: { id: chocolateId } })
    })
})

async function sessionOfUser(userId: number) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: userPrivateSelection })
    const memberships = await prisma.membership.findMany({
        where: { userId, active: true },
        select: { groupId: true, order: true, admin: true, active: true },
    })
    return Session.fromJsObject({ user, permissions: ['PURCHASE_USE'], memberships })
}

async function createKioskKey(name: string) {
    const apiKey = await apiKeyOperations.create.internalCall({ data: { name } })
    await prisma.apiKey.update({ where: { id: apiKey.id }, data: { permissions: ['PURCHASE_ADMIN'] } })
    return apiKey.key
}

function keyOf(name: string) {
    return `${name}-${'k'.repeat(16)}`
}
