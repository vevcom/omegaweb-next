import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { shopOperations } from '@/services/shop/shop/operations'
import { activeMembersOf, testSession } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'

const unauthenticated = new Smorekopp('UNAUTHENTICATED')

let order: number
let customers: number
let keepers: number

beforeAll(async () => {
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    customers = await createManualGroup('butikkunder')
    keepers = await createManualGroup('butikkdrivere')
})

describe('a shop with a level of its own for each group', () => {
    test('starts out with the levels it is given, each in its place, and is read with both', async () => {
        const { id: shopId } = await createShop('Butikk med nivåer')

        await expect(shopOperations.read({ params: { shopId }, session: memberOf(customers) })).resolves.toMatchObject({
            visibility: {
                regularLevel: { requirements: [{ conditions: [activeMembersOf(customers)] }] },
                adminLevel: { requirements: [{ conditions: [activeMembersOf(keepers)] }] },
            },
        })
        await expect(shopOperations.read({ params: { shopId }, session: testSession({}) })).rejects.toThrow(unauthenticated)
    })

    test('is changed by the admin level, not by the regular level', async () => {
        const { id: shopId } = await createShop('Butikk som endres')
        const createProduct = (session: SessionMaybeUser) => shopOperations.createProduct({
            params: { shopId },
            data: { name: 'Brus', description: '', price: 10 },
            session,
        })
        const update = (session: SessionMaybeUser) => shopOperations.update({
            params: { shopId },
            data: { name: 'Endret butikk', description: '' },
            session,
        })

        await expect(update(memberOf(customers))).rejects.toThrow(unauthenticated)
        await expect(createProduct(memberOf(customers))).rejects.toThrow(unauthenticated)

        await expect(update(memberOf(keepers))).resolves.toMatchObject({ name: 'Endret butikk' })
        const { id: productId } = await createProduct(memberOf(keepers))

        const takeOffSale = (session: SessionMaybeUser) => shopOperations.updateProduct({
            params: { shopId, productId }, data: { price: 10, active: false }, session,
        })
        await expect(takeOffSale(memberOf(customers))).rejects.toThrow(unauthenticated)
        await expect(takeOffSale(memberOf(keepers))).resolves.toMatchObject({ active: false })
    })
})

function createShop(name: string) {
    return shopOperations.create({
        data: {
            name,
            description: 'Laget av testene',
            visibilityRegularRequirements: [{ conditions: [activeMembersOf(customers)] }],
            visibilityAdminRequirements: [{ conditions: [activeMembersOf(keepers)] }],
        },
        session: testSession({ permissions: ['SHOP_ADMIN'] }),
    })
}

function memberOf(groupId: number) {
    return testSession({ memberships: [{ groupId, order, active: true, admin: false }] })
}

async function createManualGroup(name: string) {
    const { id } = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name, shortName: name } } },
    })
    return id
}
