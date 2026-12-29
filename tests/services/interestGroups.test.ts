import { expectNotFound } from 'tests/expectNotFound'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'
import { afterEach, describe, expect, test } from '@jest/globals'

const session = testSession({ permissions: ['INTEREST_GROUP_ADMIN', 'INTEREST_GROUP_USE'] })

const createInterestGroup = (name: string) => interestGroupOperations.create({ data: { name }, session })

async function createPensioned(name: string) {
    const interestGroup = await createInterestGroup(name)
    await interestGroupOperations.pension({
        params: { groupId: interestGroup.groupId },
        data: { pensioned: true },
        session,
    })
    return interestGroup
}

afterEach(async () => {
    const interestGroups = await prisma.interestGroup.findMany({ where: { name: { startsWith: 'Prøve' } } })
    for (const { id } of interestGroups) await interestGroupOperations.destroy.internalCall({ params: { id } })
})

describe('interest groups', () => {
    test('are listed by name, with their sections and whether they are pensioned', async () => {
        const second = await createInterestGroup('Prøve B')
        const first = await createPensioned('Prøve A')

        const listed = (await interestGroupOperations.readMany({ session })).filter(({ name }) => name.startsWith('Prøve'))

        expect(listed).toMatchObject([
            { id: first.id, group: { pensioned: true }, articleSection: { id: first.articleSectionId, cmsImage: null } },
            { id: second.id, group: { pensioned: false }, articleSection: { id: second.articleSectionId } },
        ])
        expect(await interestGroupOperations.read({ params: { id: first.id }, session })).toEqual(listed[0])
    })

    test('are searched with the pensioned last, also among the first that are asked for', async () => {
        await createPensioned('Prøve A')
        await createInterestGroup('Prøve D')
        await createPensioned('Prøve B')
        await createInterestGroup('Prøve C')
        await createInterestGroup('Prøve E')
        const namesOf = async (limit?: number) => (
            await interestGroupOperations.search()({ params: { query: 'pRØVE', limit }, session })
        ).rows.map(({ name }) => name)

        expect(await namesOf()).toEqual(['Prøve C', 'Prøve D', 'Prøve E', 'Prøve A', 'Prøve B'])
        expect(await namesOf(2)).toEqual(['Prøve C', 'Prøve D'])
        expect(await namesOf(4)).toEqual(['Prøve C', 'Prøve D', 'Prøve E', 'Prøve A'])
    })

    test('are destroyed with their sections and groups', async () => {
        const { id, articleSectionId, groupId } = await createInterestGroup('Prøve slett')

        await interestGroupOperations.destroy({ params: { id }, session })

        expect(await prisma.interestGroup.count({ where: { id } })).toBe(0)
        expect(await prisma.articleSection.count({ where: { id: articleSectionId } })).toBe(0)
        expect(await prisma.group.count({ where: { id: groupId } })).toBe(0)
    })

    test('change their own section alone', async () => {
        const [mine, other] = [await createInterestGroup('Prøve min'), await createInterestGroup('Prøve annen')]
        const updateSection = (articleSectionId: number) => interestGroupOperations.articleSection.update({
            implementationParams: { interestGroupId: mine.id },
            params: { articleSectionId },
            data: { imageSize: 200 },
            session,
        })

        await expect(updateSection(mine.articleSectionId)).resolves.toMatchObject({ imageSize: 200 })
        await expect(updateSection(other.articleSectionId)).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
    })

    test('that do not exist are not found', async () => {
        await expectNotFound(
            () => interestGroupOperations.read({ params: { id: 0 }, session }),
            () => interestGroupOperations.update({ params: { id: 0 }, data: { name: 'Prøve ny' }, session }),
            () => interestGroupOperations.update.internalCall({ params: { id: 0 }, data: { name: 'Prøve ny' } }),
            () => interestGroupOperations.destroy({ params: { id: 0 }, session }),
        )
    })
})
