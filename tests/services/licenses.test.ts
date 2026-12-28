import { prisma } from '@/prisma-pn-client-instance'
import { licenseOperations } from '@/services/licenses/operations'
import { createImageInCollectionAdministratedBy } from 'tests/imageCollections'
import { testSession } from 'tests/utils'
import { expectNotFound } from 'tests/expectNotFound'
import { describe, expect, test } from '@jest/globals'

const session = testSession({ permissions: ['LICENSE_ADMIN'] })
const link = 'https://lisens.test'

describe('a license', () => {
    test('that images have is not deleted until none has it', async () => {
        const { id } = await licenseOperations.create({ data: { name: 'Lisens i bruk', link }, session })
        const imageId = await createImageInCollectionAdministratedBy('lisens')
        await prisma.image.update({ where: { id: imageId }, data: { license: { connect: { id } } } })

        await expect(licenseOperations.destroy({ params: { id }, session }))
            .rejects.toMatchObject({ errorCode: 'UNPERMITTED CASCADE' })
        expect(await prisma.license.count({ where: { id } })).toBe(1)

        await prisma.image.update({ where: { id: imageId }, data: { license: { disconnect: true } } })
        await licenseOperations.destroy({ params: { id }, session })
        expect(await prisma.license.count({ where: { id } })).toBe(0)
    })

    test('keeps what an update does not name', async () => {
        const { id } = await licenseOperations.create({ data: { name: 'Gammelt navn', link }, session })
        await licenseOperations.update({ params: { id }, data: { name: 'Nytt navn' }, session })
        expect(await prisma.license.findUniqueOrThrow({ where: { id } })).toEqual({ id, name: 'Nytt navn', link })
    })

    test('that does not exist is neither changed nor deleted', async () => {
        const params = { id: -1 }
        await expectNotFound(
            () => licenseOperations.update({ params, data: { name: 'Ingen lisens' }, session }),
            () => licenseOperations.destroy({ params, session }),
        )
    })
})

test('a standard license is made when it is read and missing, and generated anew it gets its link back', async () => {
    const where = { name: 'Paxels' }
    const params = { standardLicenseName: 'Paxels' } as const
    await prisma.image.updateMany({ where: { licenseName: where.name }, data: { licenseName: null, licenseLink: null } })
    await prisma.license.deleteMany({ where })

    const made = await licenseOperations.internal.readStandardLicense.internalCall({ params })
    expect(await prisma.license.findUnique({ where })).toEqual(made)

    await prisma.license.update({ where, data: { link } })
    expect(await licenseOperations.internal.generateStandardLicense.internalCall({ params })).toEqual(made)
})
