import { prisma } from '@/prisma-pn-client-instance'
import { newsOperations } from '@/services/news/operations'
import { expectToGoOn, moments } from 'tests/goesOn'
import { activeMembersOf, testSession } from 'tests/utils'
import { expectNotFound } from 'tests/expectNotFound'
import { beforeAll, beforeEach, describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { VisibilityRequirement } from '@/services/visibility/types'

let order: number
let readers: number
let administrators: number

beforeAll(async () => {
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    readers = await createGroup('nyhetslesere')
    administrators = await createGroup('nyhetsredaksjon')
})

beforeEach(async () => {
    await prisma.newsArticle.deleteMany()
})

describe('the news a session is shown', () => {
    test('are the published ones it passes a level of, and the drafts it administrates', async () => {
        const ofReaders = [{ conditions: [activeMembersOf(readers)] }]
        await createNews('For alle', { regular: [], published: true })
        await createNews('For lesere', { regular: ofReaders, published: true })
        await createNews('Utkast for alle', { regular: [], published: false })
        const shownTo = async (session: SessionMaybeUser) => (await newsOperations.readCurrent({ session }))
            .map(news => news.article.name)

        expect(await shownTo(memberOf())).toEqual(['For alle'])
        expect(await shownTo(memberOf(readers))).toEqual(['For lesere', 'For alle'])
        expect(await shownTo(memberOf(administrators))).toEqual(['Utkast for alle', 'For lesere', 'For alle'])
        expect(await shownTo(testSession({ user: null, memberships: [], permissions: ['NEWS_ADMIN'] }))).toHaveLength(3)
    })

    test('go on after the last one of a page, also among articles of the same moment', async () => {
        const created: { id: number }[] = []
        for (const createdAt of moments) {
            const news = await createNews('Gammel nyhet', { regular: [], published: true, endDateTime: new Date(0) })
            await prisma.article.update({ where: { id: news.articleId }, data: { createdAt } })
            created.push(news)
        }

        await expectToGoOn({
            created,
            details: undefined,
            read: newsOperations.readOldPage.internalCall,
            cursorOf: ({ id, article }) => ({ id, articleCreatedAt: article.createdAt }),
            remove: id => prisma.newsArticle.delete({ where: { id } }),
        })
    })
})

describe('changing news', () => {
    test('gives the article its new name and leaves what is not given', async () => {
        const { id } = await createNews('Gammelt navn', { regular: [], published: true })
        const params = { id }

        const renamed = await newsOperations.update.internalCall({ params, data: { name: 'Nytt navn' } })
        expect(renamed).toMatchObject({ articleName: 'Nytt navn', description: 'En nyhet' })
        await newsOperations.update.internalCall({ params, data: { description: 'Ny tekst' } })

        expect(await newsOperations.read.internalCall({ params })).toMatchObject({
            articleName: 'Nytt navn',
            description: 'Ny tekst',
            article: { name: 'Nytt navn' },
        })
    })

    test('deletes the article and both visibilities with the news', async () => {
        const news = await createNews('Slettes', { regular: [], published: false })

        await newsOperations.destroy.internalCall({ params: { id: news.id } })

        expect(await prisma.article.count({ where: { id: news.articleId } })).toBe(0)
        const visibilities = [news.visibilityAdminId, news.visibilityRegularId]
        expect(await prisma.visibility.count({ where: { id: { in: visibilities } } })).toBe(0)
    })

    test('that do not exist is refused', async () => {
        const params = { id: -1 }

        await expectNotFound(
            () => newsOperations.read.internalCall({ params }),
            () => newsOperations.update.internalCall({ params, data: { name: 'Nytt navn' } }),
            () => newsOperations.setPublished.internalCall({ params, data: { published: true } }),
            () => newsOperations.destroy.internalCall({ params }),
        )
    })
})

async function createNews(name: string, { regular, published, endDateTime }: {
    regular: VisibilityRequirement[],
    published: boolean,
    endDateTime?: Date,
}) {
    const news = await newsOperations.create.internalCall({
        data: {
            name,
            description: 'En nyhet',
            endDateTime,
            visibilityRegularRequirements: regular,
            visibilityAdminRequirements: [{ conditions: [activeMembersOf(administrators)] }],
        },
    })
    await prisma.newsArticle.update({ where: { id: news.id }, data: { published } })
    return news
}

function memberOf(...groupIds: number[]) {
    return testSession({
        user: null,
        permissions: [],
        memberships: groupIds.map(groupId => ({ groupId, order, active: true, admin: false })),
    })
}

async function createGroup(shortName: string) {
    const { id } = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name: shortName, shortName } } },
    })
    return id
}
