import { expectNotFound } from 'tests/expectNotFound'
import { svgFile } from 'tests/svgFile'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { committeeChatSpaceOperations } from '@/services/groups/committees/chatSpace'
import { committeeOperations } from '@/services/groups/committees/operations'
import { revueGroupOperations } from '@/services/revue/groups/operations'
import { afterEach, describe, expect, test } from '@jest/globals'

const session = testSession({ permissions: ['COMMITTEE_ADMIN', 'COMMITTEE_USE'] })

const createCommittee = (shortName: string, logo: { imageFile?: File } = {}) => committeeOperations.create({
    data: { name: `Prøvekomité ${shortName}`, shortName, ...logo },
    session,
})

const uploadLogo = (shortName: string) => committeeOperations.updateLogo({
    params: { shortName },
    data: { imageFile: svgFile(), imageAlt: 'Ny logo' },
    session,
})

const imageExists = async (id: number | null) => await prisma.image.count({ where: { id: id ?? 0 } }) === 1

afterEach(async () => {
    await prisma.revueGroup.deleteMany({ where: { committee: { name: { startsWith: 'Prøvekomité' } } } })
    const committees = await prisma.committee.findMany({ where: { name: { startsWith: 'Prøvekomité' } } })
    for (const { id, groupId } of committees) {
        await prisma.group.update({ where: { id: groupId }, data: { pensioned: false } })
        await committeeOperations.destroy.internalCall({ params: { id } })
    }
    await prisma.chatSpace.deleteMany()
})

describe('a committee', () => {
    test('is read by its id and by its short name, with its group, article and logo', async () => {
        const { id, groupId, committeeArticleId } = await createCommittee('prove-les', { imageFile: svgFile() })
        await createCommittee('prove-annen')

        const committee = await committeeOperations.read({ params: { shortName: 'prove-les' }, session })

        expect(committee).toMatchObject({
            id,
            logoImage: { alt: 'Komitélogoen til Prøvekomité prove-les', processedFiles: null },
            committeeArticle: { id: committeeArticleId },
            group: { id: groupId, groupType: 'COMMITTEE', pensioned: false },
        })
        expect(committee.coverImage).toEqual(committee.committeeArticle.coverImage)
        expect(await committeeOperations.read({ params: { id }, session })).toEqual(committee)
    })

    test('shows the default logo until it has one of its own', async () => {
        await createCommittee('prove-uten-logo')
        const logoOf = async (shortName: string) => (await committeeOperations.readAll({ session }))
            .find(committee => committee.shortName === shortName)?.logoImage

        expect(await logoOf('prove-uten-logo')).toMatchObject({ standardImage: 'DEFAULT_COMMITTEE_LOGO' })
        const logo = await uploadLogo('prove-uten-logo')
        expect(await logoOf('prove-uten-logo')).toMatchObject({ id: logo.id })
    })

    test('given a new logo loses the one before', async () => {
        const { id, logoImageId } = await createCommittee('prove-ny-logo', { imageFile: svgFile() })

        const logo = await uploadLogo('prove-ny-logo')

        expect(await prisma.committee.findUniqueOrThrow({ where: { id } })).toMatchObject({ logoImageId: logo.id })
        expect(await imageExists(logoImageId)).toBe(false)
    })

    test('is destroyed with its logo, article, paragraph and group', async () => {
        const committee = await createCommittee('prove-slett', { imageFile: svgFile() })

        await committeeOperations.destroy({ params: { id: committee.id }, session })

        expect(await imageExists(committee.logoImageId)).toBe(false)
        expect(await prisma.article.count({ where: { id: committee.committeeArticleId } })).toBe(0)
        expect(await prisma.cmsParagraph.count({ where: { id: committee.paragraphId } })).toBe(0)
        expect(await prisma.group.count({ where: { id: committee.groupId } })).toBe(0)
    })

    test('that something still points at is not destroyed, nor its chat space', async () => {
        const committee = await createCommittee('prove-revy')
        const space = await committeeChatSpaceOperations.create.internalCall({ params: { groupId: committee.groupId } })
        await revueGroupOperations.create.internalCall({
            params: {},
            data: { type: 'COMMITTEE', name: 'Prøvestyret', committeeId: committee.id },
        })

        await expect(committeeOperations.destroy({ params: { id: committee.id }, session }))
            .rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })

        expect(await prisma.committee.count({ where: { id: committee.id } })).toBe(1)
        expect(await prisma.chatSpace.findUniqueOrThrow({ where: { id: space.id } })).toMatchObject({ destroyedAt: null })
    })

    test('changes its own article alone, and the cover image of it', async () => {
        const mine = await createCommittee('prove-min')
        const other = await createCommittee('prove-andres')
        const implementationParams = { shortName: mine.shortName }
        const rename = (articleId: number) => committeeOperations.article.update({
            implementationParams, params: { articleId }, data: { name: 'Prøvenavn' }, session,
        })
        const renameCover = async (articleId: number) => {
            const { coverImageId } = await prisma.article.findUniqueOrThrow({ where: { id: articleId } })
            return await committeeOperations.article.coverImage({
                implementationParams, params: { cmsImageId: coverImageId }, data: { name: 'Prøveforside' }, session,
            })
        }

        await expect(rename(mine.committeeArticleId)).resolves.toMatchObject({ name: 'Prøvenavn' })
        await expect(rename(other.committeeArticleId)).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
        await expect(renameCover(mine.committeeArticleId)).resolves.toMatchObject({ name: 'Prøveforside' })
        await expect(renameCover(other.committeeArticleId)).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
    })

    test('that does not exist is not found', async () => {
        const shortName = 'prove-finnes-ikke'
        await expectNotFound(
            () => committeeOperations.read({ params: { id: 0 }, session }),
            () => committeeOperations.read({ params: { shortName }, session }),
            () => committeeOperations.readArticle({ params: { shortName }, session }),
            () => committeeOperations.readParagraph({ params: { shortName }, session }),
            () => committeeOperations.update({ params: { id: 0 }, data: { name: 'Ny' }, session }),
            () => committeeOperations.destroy({ params: { id: 0 }, session }),
            () => committeeOperations.updateLogo.internalCall({
                params: { shortName },
                data: { imageFile: svgFile(), imageAlt: 'Ny logo' },
            }),
        )
    })
})

describe('the search of committees', () => {
    test('matches the name or the short name in any case, and gives the first in the order of the admins', async () => {
        const [first, second, third] = [
            await createCommittee('prove-sok-c'), await createCommittee('prove-sok-b'), await createCommittee('prove-sok-a'),
        ]
        await prisma.committee.update({ where: { id: third.id }, data: { position: first.position - 1 } })
        const idsOf = async (params: { query: string, limit?: number }) => (
            await committeeOperations.search()({ params, session })
        ).rows.map(({ id }) => id)

        expect(await idsOf({ query: 'PRØVEKOMITÉ PROVE-SOK' })).toEqual([third.id, first.id, second.id])
        expect(await idsOf({ query: 'prove-sok', limit: 2 })).toEqual([third.id, first.id])
        await committeeOperations.update({ params: { id: third.id }, data: { name: 'Prøvekomité' }, session })
        expect(await idsOf({ query: 'sok-A' })).toEqual([third.id])
    })
})
