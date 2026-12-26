import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { CabinProduct, CabinProductPrice } from '@/prisma-generated-pn-types'

const cabinAdmin = Session.fromJsObject({ memberships: [], permissions: ['CABIN_ADMIN'], user: null })
const cabinUser = Session.fromJsObject({ memberships: [], permissions: ['CABIN_USE'], user: null })

const corrected = { description: 'Helg', price: 250, cronInterval: '* * 5-6', memberShare: 0 }

let bed: CabinProduct
let releasedPrice: CabinProductPrice
let unreleasedPrice: CabinProductPrice

beforeAll(async () => {
    bed = await prisma.cabinProduct.findFirstOrThrow({ where: { type: 'BED' } })
    releasedPrice = await prisma.cabinProductPrice.findFirstOrThrow({
        where: { cabinProductId: bed.id },
        orderBy: { PricePeriod: { validFrom: 'asc' } },
    })
    const { releaseUntil } = await prisma.releasePeriod.findFirstOrThrow({ orderBy: { releaseUntil: 'desc' } })
    unreleasedPrice = await prisma.cabinProductPrice.create({
        data: {
            description: 'Hleg',
            price: 25_00,
            memberShare: 0,
            product: { connect: { id: bed.id } },
            PricePeriod: { create: { validFrom: new Date(releaseUntil.getTime() + 24 * 60 * 60 * 1000) } },
        },
    })
})

describe('a cabin product entered wrong', () => {
    test('is given another name, and keeps its type and amount', async () => {
        await cabinProductOperations.update({ params: { id: bed.id }, data: { name: 'Dobbeltseng' }, session: cabinAdmin })

        expect(await prisma.cabinProduct.findUniqueOrThrow({ where: { id: bed.id } }))
            .toMatchObject({ name: 'Dobbeltseng', type: bed.type, amount: bed.amount })
    })

    test('has a price corrected while its period is not released', async () => {
        await cabinProductOperations.updatePrice({
            params: { cabinProductPriceId: unreleasedPrice.id },
            data: corrected,
            session: cabinAdmin,
        })

        expect(await prisma.cabinProductPrice.findUniqueOrThrow({ where: { id: unreleasedPrice.id } })).toEqual({
            ...unreleasedPrice,
            ...corrected,
            price: 250_00,
        })
    })

    test('keeps its place, and its prices theirs, among the others', async () => {
        const before = await cabinProductOperations.readMany({ session: cabinUser })
        const [{ id, name, CabinProductPrice: [firstPrice] }] = before
        await cabinProductOperations.update({ params: { id }, data: { name }, session: cabinAdmin })
        await prisma.cabinProductPrice.update({
            where: { id: firstPrice.id },
            data: { description: firstPrice.description },
        })

        const after = await cabinProductOperations.readMany({ session: cabinUser })
        expect(after.map(product => product.id)).toEqual(before.map(product => product.id))
        expect(after[0].CabinProductPrice.map(price => price.id))
            .toEqual(before[0].CabinProductPrice.map(price => price.id))
    })

    test('keeps a price whose period is released', async () => {
        await expect(cabinProductOperations.updatePrice({
            params: { cabinProductPriceId: releasedPrice.id },
            data: corrected,
            session: cabinAdmin,
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))

        expect(await prisma.cabinProductPrice.findUniqueOrThrow({ where: { id: releasedPrice.id } }))
            .toEqual(releasedPrice)
    })

    test('is corrected by no one who may only book', async () => {
        const refused = expect.objectContaining({ errorCode: 'UNAUTHENTICATED' })

        await expect(cabinProductOperations.update({
            params: { id: bed.id },
            data: { name: 'Hengekøye' },
            session: cabinUser,
        })).rejects.toEqual(refused)
        await expect(cabinProductOperations.updatePrice({
            params: { cabinProductPriceId: unreleasedPrice.id },
            data: corrected,
            session: cabinUser,
        })).rejects.toEqual(refused)
    })
})

describe('deleting a price', () => {
    const newPrice = () => prisma.cabinProductPrice.create({
        data: {
            description: 'Feil',
            price: 25_00,
            memberShare: 0,
            cabinProductId: bed.id,
            pricePeriodId: unreleasedPrice.pricePeriodId,
        },
    })
    const idsOfPrices = async () => (await prisma.cabinProductPrice.findMany({ orderBy: { id: 'asc' } }))
        .map(price => price.id)

    test('takes that one away while its period is not released, and no other', async () => {
        const before = await idsOfPrices()
        const { id } = await newPrice()

        await cabinProductOperations.destroyPrice({ params: { cabinProductPriceId: id }, session: cabinAdmin })

        expect(await idsOfPrices()).toEqual(before)
    })

    test('is refused when its period is released', async () => {
        const before = await idsOfPrices()

        await expect(cabinProductOperations.destroyPrice({
            params: { cabinProductPriceId: releasedPrice.id },
            session: cabinAdmin,
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))

        expect(await idsOfPrices()).toEqual(before)
    })

    test('is for no one who may only book', async () => {
        const { id } = await newPrice()

        await expect(cabinProductOperations.destroyPrice({
            params: { cabinProductPriceId: id },
            session: cabinUser,
        })).rejects.toEqual(expect.objectContaining({ errorCode: 'UNAUTHENTICATED' }))

        expect(await idsOfPrices()).toContain(id)
    })
})
