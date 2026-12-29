import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { newsOperations } from '@/services/news/operations'
import { activeMembersOf, testSession } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { SessionMaybeUser } from '@/auth/session/Session'

const unauthenticated = new Smorekopp('UNAUTHENTICATED')

let order: number
let readers: number
let editors: number

beforeAll(async () => {
    order = (await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })).order
    readers = await createManualGroup('nyhetslesere')
    editors = await createManualGroup('nyhetsredaktorer')
})

describe('a news article with a level of its own for each group', () => {
    test('starts out with the levels it is given, each in its place', async () => {
        const news = await createNews()

        expect(await newsOperations.visibility.readDoubleLevelMatrix({
            implementationParams: { id: news.id },
            session: memberOf(readers),
        })).toEqual({
            regularLevel: { requirements: [{ conditions: [activeMembersOf(readers)] }] },
            adminLevel: { requirements: [{ conditions: [activeMembersOf(editors)] }] },
        })
    })

    test('is read by the regular level once published, and before that by the admin level alone', async () => {
        const news = await createNews()
        const read = (session: SessionMaybeUser) => newsOperations.read({ params: { id: news.id }, session })

        await expect(read(memberOf(readers))).rejects.toThrow(unauthenticated)
        await expect(read(memberOf(editors))).resolves.toMatchObject({ id: news.id })

        await prisma.newsArticle.update({ where: { id: news.id }, data: { published: true } })

        await expect(read(memberOf(readers))).resolves.toMatchObject({ id: news.id })
        await expect(read(testSession({}))).rejects.toThrow(unauthenticated)
    })

    test('is changed by the admin level, not by the regular level', async () => {
        const news = await createNews()
        const changes = (session: SessionMaybeUser) => [
            () => newsOperations.update({ params: { id: news.id }, data: { description: 'Endret' }, session }),
            () => newsOperations.setPublished({ params: { id: news.id }, data: { published: true }, session }),
            () => newsOperations.article.update({
                implementationParams: { newsId: news.id },
                params: { articleId: news.articleId },
                data: { name: 'Endret' },
                session,
            }),
        ]

        for (const change of changes(memberOf(readers))) await expect(change()).rejects.toThrow(unauthenticated)
        expect(await readStored(news.id)).toMatchObject({
            description: news.description, published: false, articleName: news.articleName,
        })

        for (const change of changes(memberOf(editors))) await change()
        expect(await readStored(news.id)).toMatchObject({ description: 'Endret', published: true, articleName: 'Endret' })
    })

    test('is destroyed by the admin level, along with its article and both levels', async () => {
        const news = await createNews()
        const destroy = (session: SessionMaybeUser) => newsOperations.destroy({ params: { id: news.id }, session })

        await expect(destroy(memberOf(readers))).rejects.toThrow(unauthenticated)
        expect(await readStored(news.id)).not.toBeNull()

        await destroy(memberOf(editors))
        expect(await readStored(news.id)).toBeNull()
        expect(await prisma.article.count({ where: { id: news.articleId } })).toBe(0)
        expect(await prisma.visibility.count({
            where: { id: { in: [news.visibilityRegularId, news.visibilityAdminId] } },
        })).toBe(0)
    })
})

function createNews() {
    return newsOperations.create({
        data: {
            name: 'Testnyhet',
            description: 'Laget av testene',
            visibilityRegularRequirements: [{ conditions: [activeMembersOf(readers)] }],
            visibilityAdminRequirements: [{ conditions: [activeMembersOf(editors)] }],
        },
        session: testSession({ permissions: ['NEWS_CREATE'] }),
    })
}

function readStored(id: number) {
    return prisma.newsArticle.findUnique({ where: { id } })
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
