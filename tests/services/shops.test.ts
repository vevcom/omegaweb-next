import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { productOperations } from '@/services/shop/product/operations'
import { shopOperations } from '@/services/shop/shop/operations'
import { activeMembersOf, testSession } from 'tests/utils'
import { expectNotFound } from 'tests/expectNotFound'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'

let order: number
let customersGroupId: number
let shopId: number
let openShopId: number

beforeAll(async () => {
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    const createGroup = async (name: string) => (await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name, shortName: name } } },
    })).id
    customersGroupId = await createGroup('butikk-kunder')
    const visibilityAdminRequirements = [{ conditions: [activeMembersOf(await createGroup('butikk-admin'))] }]

    const createShop = async (name: string, visibilityRegularRequirements: typeof visibilityAdminRequirements) =>
        (await shopOperations.create.internalCall({
            data: { name, description: '', visibilityAdminRequirements, visibilityRegularRequirements },
        })).id
    shopId = await createShop('Kundebutikk', [{ conditions: [activeMembersOf(customersGroupId)] }])
    openShopId = await createShop('Åpen butikk', [])
})

describe('shops', () => {
    test('are listed for those who may see them, and all of them for SHOP_ADMIN', async () => {
        const listed = async (session: AnySession) =>
            (await shopOperations.readMany({ session })).map(({ id }) => id).filter(id => [shopId, openShopId].includes(id))
        const member = (active: boolean) =>
            testSession({ memberships: [{ groupId: customersGroupId, order, active, admin: false }] })

        expect(await listed(member(true))).toEqual(expect.arrayContaining([shopId, openShopId]))
        expect(await listed(member(false))).toEqual([openShopId])
        expect(await listed(Session.empty())).toEqual([openShopId])
        expect(await listed(testSession({ permissions: ['SHOP_ADMIN'] })))
            .toEqual(expect.arrayContaining([shopId, openShopId]))
    })

    test('sell a product at their own price, and else at the one suggested', async () => {
        const params = { shopId }
        const { id: productId } = await shopOperations.createProduct.internalCall({
            params, data: { name: 'Vare med pris', description: '', price: 12.5 },
        })
        const { id: withoutPrice } = await productOperations.create.internalCall({
            data: { name: 'Uprist vare', description: '' },
        })
        const connect = (id: number, optionalPrice?: number) => shopOperations.connectProduct.internalCall({
            params: { shopId: openShopId }, data: { productId: id, optionalPrice },
        })

        expect((await shopOperations.read.internalCall({ params })).products)
            .toMatchObject([{ id: productId, price: 12_50, active: true, soldElsewhere: false }])
        expect((await shopOperations.readProductsToConnect.internalCall({ params: { shopId: openShopId } }))
            .map(({ id }) => id)).toEqual(expect.arrayContaining([productId, withoutPrice]))

        expect(await productOperations.readMany.internalCall({})).toMatchObject([
            { id: withoutPrice, image: { image: null } },
            { id: productId, image: { image: null } },
        ])

        await expect(connect(withoutPrice)).rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        expect(await connect(productId)).toMatchObject({ price: 12_50 })
        expect(await connect(withoutPrice, 20)).toMatchObject({ price: 20_00 })
        await expect(connect(productId, 30)).rejects.toMatchObject({ errorCode: 'DUPLICATE' })

        await shopOperations.updateProduct.internalCall({
            params: { shopId: openShopId, productId }, data: { price: 15, active: false },
        })
        expect((await shopOperations.read.internalCall({ params })).products)
            .toMatchObject([{ id: productId, price: 12_50, active: true, soldElsewhere: true }])
        expect(await shopOperations.readProductsToConnect.internalCall({ params: { shopId: openShopId } })).toEqual([])
    })

    test('and products that do not exist are refused', async () => {
        const data = { name: 'Finnes ikke', description: '' }

        await expectNotFound(
            () => shopOperations.read.internalCall({ params: { shopId: -1 } }),
            () => shopOperations.update.internalCall({ params: { shopId: -1 }, data }),
            () => shopOperations.connectToLedgerAccount.internalCall({ params: { shopId }, data: { ledgerAccountId: -1 } }),
            () => shopOperations.connectProduct.internalCall({ params: { shopId }, data: { productId: -1 } }),
            () => shopOperations.updateProduct.internalCall({
                params: { shopId, productId: -1 }, data: { price: 10, active: true },
            }),
            () => productOperations.read.internalCall({ params: { productId: -1 } }),
            () => productOperations.update.internalCall({ params: { productId: -1 }, data }),
        )
    })
})
