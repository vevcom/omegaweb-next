import { prisma } from '@/prisma-pn-client-instance'
import { promoOperations } from '@/services/promo/operations'
import { svgFile } from 'tests/svgFile'
import { testSession } from 'tests/utils'
import { expectNotFound } from 'tests/expectNotFound'
import { beforeEach, describe, expect, test } from '@jest/globals'

const session = testSession({ permissions: ['FRONTPAGE_ADMIN'] })
const visitor = testSession({})

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000)
const promo = { title: 'Promo', text: 'En promo', link: '/events', startDate: daysFromNow(-1), endDate: daysFromNow(1) }
const image = { imageName: 'Promobilde', imageAlt: 'Et promobilde', imageFile: svgFile() }

const create = (changed: Partial<typeof promo> = {}) => promoOperations.create({
    data: { ...promo, ...changed, ...image },
    session,
})

beforeEach(async () => {
    await prisma.promo.deleteMany()
})

describe('a promo', () => {
    test('is read with its image as it was made', async () => {
        const created = await create()
        expect(created).toMatchObject({
            ...promo,
            image: { id: created.imageId, alt: image.imageAlt, processedFiles: null },
        })
        expect(await promoOperations.read({ params: { promoId: created.id }, session })).toEqual(created)
    })

    test('takes a new image, and the one it had is deleted', async () => {
        const { id: promoId, imageId } = await create()
        const newImage = await promoOperations.updateImage({ params: { promoId }, data: image, session })

        expect(await promoOperations.read({ params: { promoId }, session })).toMatchObject({ image: { id: newImage.id } })
        expect(await prisma.image.count({ where: { id: imageId } })).toBe(0)
    })

    test('is deleted with its image', async () => {
        const { id: promoId, imageId } = await create()
        await promoOperations.destroy({ params: { promoId }, session })

        expect(await prisma.promo.count()).toBe(0)
        expect(await prisma.image.count({ where: { id: imageId } })).toBe(0)
    })

    test('that does not exist is not read, changed or deleted', async () => {
        const params = { promoId: -1 }
        await expectNotFound(
            () => promoOperations.read({ params, session }),
            () => promoOperations.update({ params, data: promo, session }),
            () => promoOperations.updateImage({ params, data: image, session }),
            () => promoOperations.destroy({ params, session }),
        )
    })
})

test('the promo shown is the last one made of those active now, and all are listed by when they start', async () => {
    expect(await promoOperations.readActive({ session: visitor })).toBeNull()

    const over = await create({ startDate: daysFromNow(-3), endDate: daysFromNow(-2) })
    const first = await create({ startDate: daysFromNow(-1) })
    const last = await create({ startDate: daysFromNow(-2) })
    const coming = await create({ startDate: daysFromNow(2), endDate: daysFromNow(3) })

    expect(await promoOperations.readActive({ session: visitor })).toEqual(last)
    expect((await promoOperations.readAll({ session })).map(({ id }) => id))
        .toEqual([coming, first, last, over].map(({ id }) => id))
})
