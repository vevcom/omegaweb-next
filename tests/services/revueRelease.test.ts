import { testSession } from 'tests/utils'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { revueOperations } from '@/services/revue/operations'
import { revueGroupOperations } from '@/services/revue/groups/operations'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { userPrivateSelection } from '@/services/users/constants'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'

const year = 2026
const shownBefore = `Omegarevyen ${year}`
const secretName = 'Det hemmelige navnet'
const secretText = 'Den hemmelige teksten'
const teaserText = 'Det som røpes'
const secretAlt = 'Den hemmelige plakaten'
const palette = {
    themeBackground: '#123456',
    themePrimary: '#abcdef',
    themeSecondary: '#fedcba',
    themeAccent: '#654321',
}

const releaseTime = new Date('2030-03-01T18:00:00Z')
const justBefore = new Date(releaseTime.getTime() - 1)
const inYear = { params: { year } }
const bandInYear = { params: { year, name: 'Band' } }
const revueAdmin = Session.fromJsObject({ user: null, permissions: ['REVUE_ADMIN'], memberships: [] })

let revueId: number
let userId: number
let readers: Record<'a visitor' | 'a user' | 'a member of the revue' | 'an admin of its group', AnySession>

beforeAll(async () => {
    const user = await prisma.user.create({
        select: userPrivateSelection,
        data: {
            username: 'revue-release',
            email: 'revue-release@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    userId = user.id

    revueId = (await revueOperations.create.internalCall({ data: { year, name: secretName, ...palette } })).id
    const withArticle = await revueOperations.readWithSecrets.internalCall(inYear)
    const teaser = await revueOperations.readTeaserArticle.internalCall(inYear)
    const addText = async (owned: 'article' | 'teaserArticle', articleId: number, text: string) => {
        const { articleSections: [section] } = await revueOperations[owned].addSection.internalCall({
            implementationParams: { revueId },
            params: { articleId },
            data: { includeParts: { cmsParagraph: true, cmsImage: false, cmsLink: false } },
        })
        await revueOperations[owned].sections.cmsParagraph.internalCall({
            implementationParams: { revueId },
            params: { paragraphId: section.cmsParagraph?.id ?? 0 },
            data: { markdown: text },
        })
    }
    await addText('article', withArticle.article.id, secretText)
    await addText('teaserArticle', teaser.id, teaserText)

    const someImage = await prisma.image.findFirstOrThrow()
    await prisma.image.update({ where: { id: someImage.id }, data: { alt: secretAlt } })
    await prisma.cmsImage.update({ where: { id: withArticle.article.coverImage.id }, data: { imageId: someImage.id } })

    const { id } = await revueGroupOperations.create.internalCall({
        params: { revueId },
        data: { type: 'REVUE_SUB_GROUP', name: 'Band' },
    })
    const { groupId } = await prisma.revueSubGroup.findFirstOrThrow({ where: { revueGroup: { id } } })
    const { order } = await omegaOrderOperations.readCurrent.internalCall({})
    await revueSubGroupOperations.addMembers.internalCall({ params: { groupId, order }, data: { userIds: [userId] } })

    const membership = { groupId, order, active: true }
    readers = {
        'a visitor': Session.empty(),
        'a user': testSession({ user, permissions: [], memberships: [] }),
        'a member of the revue': testSession({ user, permissions: [], memberships: [{ ...membership, admin: false }] }),
        'an admin of its group': testSession({ user, permissions: [], memberships: [{ ...membership, admin: true }] }),
    }
})

beforeEach(async () => {
    await revueOperations.update.internalCall({ params: { revueId }, data: { releaseTime, themeSecret: true } })
})

afterEach(() => {
    jest.useRealTimers()
})

afterAll(async () => {
    await revueOperations.destroy.internalCall({ params: { revueId } })
})

describe.each(['a visitor', 'a user', 'a member of the revue', 'an admin of its group'] as const)('%s', reader => {
    /** Everything the reader is answered of the revue, refusals left out. */
    const allThatIsRead = async (session: AnySession) => {
        const answers = await Promise.allSettled([
            revueOperations.read({ ...inYear, session }),
            revueOperations.readMany({ session }),
            revueOperations.readManyWithSecrets({ session }),
            revueOperations.readWithSecrets({ ...inYear, session }),
            revueOperations.readTeaserArticle({ ...inYear, session }),
            revueGroupOperations.readInRevue({ ...bandInYear, session }),
            revueGroupOperations.readMemberProfilesInRevue({ ...bandInYear, session }),
            revueGroupOperations.readManyInRevue({ params: { revueId }, session }),
            revueGroupOperations.readManyOfUser({ params: { userId }, session }),
            revueGroupOperations.readManyForNewRevue({ session }),
            revueGroupOperations.read({ params: { name: 'Band' }, session }),
        ])
        return JSON.stringify(answers.map(answer => (
            answer.status === 'fulfilled' ? answer.value : String(answer.reason)
        )))
    }

    test.each([
        ['until the release', releaseTime],
        ['while no release time is set', null],
    ])('is given no secret %s, by any read', async (_when, time) => {
        await revueOperations.update.internalCall({ params: { revueId }, data: { releaseTime: time } })
        setNow(justBefore)

        const read = await allThatIsRead(readers[reader])
        for (const secret of [secretName, secretText, secretAlt, ...Object.values(palette)]) {
            expect(read).not.toContain(secret)
        }
        expect(read).toContain(shownBefore)
        expect(read).toContain(teaserText)
        await expect(revueOperations.readWithSecrets({ ...inYear, session: readers[reader] })).rejects.toThrow()
    })

    test('is given the colours before the release when they are no secret, and not the rest', async () => {
        await revueOperations.update.internalCall({ params: { revueId }, data: { themeSecret: false } })
        setNow(justBefore)

        const revue = await revueOperations.read({ ...inYear, session: readers[reader] })
        expect(revue).toMatchObject({ name: shownBefore, released: false, palette })
        const [card] = await revueOperations.readMany({ session: readers[reader] })
        expect(card).toMatchObject({ name: shownBefore, released: false, palette, coverImage: null })
    })

    test('is given all of it from the release, and the teaser still', async () => {
        setNow(releaseTime)
        const session = readers[reader]

        const revue = await revueOperations.read({ ...inYear, session })
        expect(revue).toMatchObject({ name: secretName, released: true, palette })
        const [card] = await revueOperations.readMany({ session })
        expect(card).toMatchObject({ name: secretName, palette, coverImage: { alt: secretAlt } })
        expect(JSON.stringify(await revueOperations.readWithSecrets({ ...inYear, session }))).toContain(secretText)
        expect(JSON.stringify(await revueOperations.readTeaserArticle({ ...inYear, session }))).toContain(teaserText)
        expect((await revueGroupOperations.readInRevue({ ...bandInYear, session })).revue.name).toBe(secretName)
    })

    test('changes neither article', async () => {
        const withArticle = await revueOperations.readWithSecrets.internalCall(inYear)
        const teaser = await revueOperations.readTeaserArticle.internalCall(inYear)
        const args = { implementationParams: { revueId }, data: { name: 'Endret' }, session: readers[reader] }

        await expect(revueOperations.article.update({ ...args, params: { articleId: withArticle.article.id } }))
            .rejects.toThrow()
        await expect(revueOperations.teaserArticle.update({ ...args, params: { articleId: teaser.id } }))
            .rejects.toThrow()
    })
})

test('a revue admin is given all of it before the release', async () => {
    setNow(justBefore)

    const revue = await revueOperations.readWithSecrets({ ...inYear, session: revueAdmin })
    expect(revue).toMatchObject({ name: secretName, released: false, ...palette })
    expect(JSON.stringify(revue.article)).toContain(secretText)
    expect(await revueOperations.readManyWithSecrets({ session: revueAdmin }))
        .toEqual([expect.objectContaining({ name: secretName, released: false })])
})

test('clearing the release time of a released revue makes it secret again', async () => {
    setNow(releaseTime)
    await revueOperations.update({ params: { revueId }, data: { releaseTime: null }, session: revueAdmin })

    expect(await revueOperations.read({ ...inYear, session: Session.empty() })).toMatchObject({ name: shownBefore })
})

test('neither article is changed as the other', async () => {
    const { article } = await revueOperations.readWithSecrets.internalCall(inYear)
    const teaser = await revueOperations.readTeaserArticle.internalCall(inYear)
    const args = { implementationParams: { revueId }, data: { name: 'Endret' }, session: revueAdmin }

    await expect(revueOperations.article.update({ ...args, params: { articleId: teaser.id } })).rejects.toThrow()
    await expect(revueOperations.teaserArticle.update({ ...args, params: { articleId: article.id } })).rejects.toThrow()
})

test('a revue made without a teaser gets one, the same for all who read it at once', async () => {
    const other = await revueOperations.create.internalCall({ data: { year: 2020, name: 'Uten teaser', ...palette } })
    await prisma.revue.update({ where: { id: other.id }, data: { teaserArticleId: null } })

    const read = () => revueOperations.readTeaserArticle({ params: { year: 2020 }, session: Session.empty() })
    const articlesBefore = await prisma.article.count()
    const atOnce = await Promise.all(Array.from({ length: 6 }, read))
    expect(new Set(atOnce.map(({ id }) => id)).size).toBe(1)
    expect((await read()).id).toBe(atOnce[0].id)
    expect(await prisma.article.count()).toBe(articlesBefore + 1)

    await revueOperations.destroy.internalCall({ params: { revueId: other.id } })
})

/** Only the clock is faked, since the database client waits on real timers. */
function setNow(now: Date) {
    jest.useFakeTimers({
        now,
        doNotFake: [
            'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
            'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout',
        ],
    })
}
