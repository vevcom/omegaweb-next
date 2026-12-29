import { prisma } from '@/prisma-pn-client-instance'
import { ombulOperations } from '@/services/ombul/operations'
import { expectNotFound } from 'tests/expectNotFound'
import { afterEach, describe, expect, test } from '@jest/globals'
import sharp from 'sharp'

afterEach(async () => {
    await prisma.ombul.deleteMany()
})

describe('ombul', () => {
    test('given no number get the next of their year, and are listed newest first', async () => {
        await createOmbul({ name: 'Første', year: 2020 })
        await createOmbul({ name: 'Femte', year: 2020, issueNumber: 5 })
        await createOmbul({ name: 'Året etter', year: 2021 })
        await createOmbul({ name: 'Sjette', year: 2020 })

        const listed = await ombulOperations.readAll.internalCall({})
        expect(listed.map(({ name, issueNumber }) => [name, issueNumber])).toEqual([
            ['Året etter', 1],
            ['Sjette', 6],
            ['Femte', 5],
            ['Første', 1],
        ])
        expect(listed[0]).toMatchObject({ coverImage: { alt: 'Forsiden til Året etter' }, paragraph: { contentMd: '' } })
        expect(await ombulOperations.readLatest.internalCall({})).toMatchObject({ name: 'Året etter' })
    })

    test('with the number of another are refused, and leave no cover or paragraph', async () => {
        await createOmbul({ name: 'Første', year: 2020, issueNumber: 1 })
        const counts = () => Promise.all([prisma.image.count(), prisma.cmsParagraph.count()])
        const before = await counts()

        await expect(createOmbul({ name: 'Dobbel', year: 2020, issueNumber: 1 }))
            .rejects.toMatchObject({ errorCode: 'DUPLICATE' })

        expect(await counts()).toEqual(before)
    })

    test('get a new cover in place of the old one', async () => {
        const { id, coverImageId } = await createOmbul({ name: 'Første', year: 2020 })

        const cover = await ombulOperations.updateCoverImage.internalCall({
            params: { ombulId: id },
            data: { imageFile: await image(), imageAlt: 'Ny forside' },
        })

        expect(await ombulOperations.read.internalCall({ params: { id } })).toMatchObject({
            coverImage: { id: cover.id, alt: 'Ny forside' },
        })
        expect(await prisma.image.count({ where: { id: coverImageId } })).toBe(0)
    })

    test('are deleted with their cover and paragraph', async () => {
        const { id, coverImageId, paragraphId } = await createOmbul({ name: 'Første', year: 2020 })

        await ombulOperations.destroy.internalCall({ params: { id } })

        expect(await prisma.image.count({ where: { id: coverImageId } })).toBe(0)
        expect(await prisma.cmsParagraph.count({ where: { id: paragraphId } })).toBe(0)
    })

    test('that do not exist are neither changed nor deleted', async () => {
        const params = { id: -1 }

        await expectNotFound(
            () => ombulOperations.update.internalCall({ params, data: { name: 'Nytt navn' } }),
            () => ombulOperations.updateFile.internalCall({ params, data: { ombulFile: pdf() } }),
            () => ombulOperations.destroy.internalCall({ params }),
        )
    })
})

async function createOmbul(data: { name: string, year: number, issueNumber?: number }) {
    return await ombulOperations.create.internalCall({
        data: { ...data, description: 'Et ombul', ombulFile: pdf(), ombulCoverImage: await image() },
    })
}

function pdf() {
    return new File(['%PDF-1.4\n%%EOF\n'], 'ombul.pdf', { type: 'application/pdf' })
}

async function image() {
    const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).png().toBuffer()
    return new File([new Uint8Array(png)], 'forside.png', { type: 'image/png' })
}
