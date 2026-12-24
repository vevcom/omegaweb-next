import { testSession } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { standardImageCollectionOperations } from '@/services/images/standard/operations'
import { userOperations } from '@/services/users/operations'
import { originalImageStore } from '@/services/images/subservice/imageFiles'
import { StandardImage } from '@/prisma-generated-pn-types'
import { describe, expect, test } from '@jest/globals'

describe('standard images', () => {
    test('are all made by the seed', async () => {
        const seeded = await prisma.image.findMany({
            where: { standardImage: { not: null } },
            select: { standardImage: true },
        })
        expect(seeded.map(image => image.standardImage).sort()).toEqual(Object.values(StandardImage).sort())
    })

    test('one missing from the database is made again when it is read', async () => {
        await prisma.image.delete({ where: { standardImage: 'REVUE_LOGO' } })

        await standardImageCollectionOperations.readStandardImage({
            params: { standardImage: 'REVUE_LOGO' },
            session: Session.empty(),
        })

        expect(await prisma.image.count({ where: { standardImage: 'REVUE_LOGO' } })).toBe(1)
    })

    test('a read that reaches a missing one answers as the next does, and makes it once', async () => {
        const user = await userOperations.create.internalCall({
            data: {
                email: 'uten-bilde@omega.ntnu.no',
                firstname: 'Uten',
                lastname: 'Bilde',
                username: 'uten-bilde',
                emailVerified: new Date().toISOString(),
            },
        })
        const readProfile = () => userOperations.readProfile({
            params: { username: user.username },
            session: testSession({ user }),
        })
        await prisma.image.delete({ where: { standardImage: 'DEFAULT_PROFILE_IMAGE' } })

        const profile = await readProfile()

        const made = await prisma.image.findUniqueOrThrow({ where: { standardImage: 'DEFAULT_PROFILE_IMAGE' } })
        expect(profile.user.image.id).toBe(made.id)
        expect(await readProfile()).toEqual(profile)
    })

    test('one changed in the database is brought back to its config, its file and its meta', async () => {
        const books = await prisma.image.findUniqueOrThrow({ where: { standardImage: 'BOOKS' } })
        const other = await originalImageStore.createFile(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))
        await prisma.image.update({
            where: { id: books.id },
            data: { fsLocationOriginal: other.name, extOriginal: other.ext, type: 'SVG', name: 'Endret', credit: null },
        })

        const restored = await standardImageCollectionOperations.internal.updateStandardImageFromConfig.internalCall({
            params: { standardImage: 'BOOKS' },
        })

        expect(restored).toMatchObject({
            id: books.id,
            type: books.type,
            extOriginal: books.extOriginal,
            name: books.name,
            credit: books.credit,
        })
        expect(restored.fsLocationOriginal).not.toBe(other.name)
    })
})
