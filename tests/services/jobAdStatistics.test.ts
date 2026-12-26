import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { Session } from '@/auth/session/Session'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { osloDateTime } from '@/lib/dates/oslo'
import { prisma } from '@/prisma-pn-client-instance'
import { careerFrontpageHighlightOperations } from '@/services/careers/frontpage/highlights/operations'
import { maxStatisticsPerRead } from '@/services/careers/jobAds/constants'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { Smorekopp } from '@/services/error'
import { testSession } from 'tests/utils'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'

const APPLY_LINK = 'https://jobb.example.com/stilling?id=1&kilde=omega'
const UNKNOWN_ID = 2_000_000_000

const visitor = Session.empty()
// A visitor has the default permissions, which hold JOBAD_USE where the ads are public.
const reader = testSession({ permissions: ['JOBAD_USE'] })
const editor = testSession({ permissions: ['JOBAD_USE', 'JOBAD_ADMIN'] })
const yesterday = osloDateTime(new Date()).minus({ days: 1 }).toJSDate()
const nextMonth = osloDateTime(new Date()).plus({ days: 30 }).toJSDate()

let companyId: number
let companyUser: AnySession
let otherCompanyUser: AnySession
let member: AnySession

beforeAll(async () => {
    companyId = (await prisma.company.create({ data: { name: 'Tellebedriften', description: '' } })).id
    companyUser = await createCompanyUser(companyId, 'telle-medlem@example.com')
    const otherCompany = await prisma.company.create({ data: { name: 'Nabobedriften', description: '' } })
    otherCompanyUser = await createCompanyUser(otherCompany.id, 'nabo-medlem@example.com')
    const user = await prisma.user.create({
        data: {
            username: 'telle-bruker',
            email: 'telle-bruker@example.com',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    member = Session.fromToken(await sessionTokenOf(user.id, 'credentials'))
})

afterEach(async () => {
    for (const { id } of await prisma.jobAd.findMany({ select: { id: true } })) {
        await jobAdOperations.destroy.internalCall({ params: { id } })
    }
})

async function createCompanyUser(ofCompany: number, email: string): Promise<AnySession> {
    const { id } = await prisma.companyUser.create({
        data: {
            companyId: ofCompany,
            email,
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'not a hash anyone can match' } },
        },
    })
    return Session.fromToken(await companySessionTokenOf(id))
}

type AdParts = { applyLink?: string, applicationDeadline?: Date, archived?: boolean }

async function createJobAdWithLink({
    applyLink = APPLY_LINK, applicationDeadline = nextMonth, archived = false,
}: AdParts = {}) {
    const { id, applyLinkId: linkId } = await jobAdOperations.create.internalCall({
        data: {
            articleName: 'Fyrvokter',
            companyId,
            description: '',
            type: 'FULL_TIME',
            deadlineKind: 'DATE',
            applicationDeadline,
        },
    })
    await jobAdOperations.updateApplyLink.internalCall({
        implementationParams: { jobAdId: id },
        params: { linkId },
        data: { url: applyLink },
    })
    if (archived) await jobAdOperations.update.internalCall({ params: { id }, data: { archived } })
    return { id, linkId }
}

const createJobAd = async (parts?: AdParts) => (await createJobAdWithLink(parts)).id
const createExpired = () => createJobAd({ applicationDeadline: yesterday })
const createArchived = () => createJobAd({ archived: true })

async function countsOf(id: number) {
    const [{ shown, opened, applyClicked }] = await jobAdOperations.readStatistics.internalCall({ params: { ids: [id] } })
    return { shown, opened, applyClicked }
}

const none = { shown: 0, opened: 0, applyClicked: 0 }

describe('the cards shown in a list', () => {
    const countShown = (countedIds: number[], session: AnySession = reader) =>
        jobAdOperations.countShown({ params: { countedIds }, session })

    test('each active ad goes up by one, and nothing else is counted or refused', async () => {
        const first = await createJobAd()
        const second = await createJobAd()
        const notShown = await createJobAd()
        const expired = await createExpired()
        const archived = await createArchived()

        await countShown([first, second, first, expired, archived, UNKNOWN_ID])
        expect(await countsOf(first)).toEqual({ ...none, shown: 1 })
        await countShown([first])

        expect(await countsOf(first)).toEqual({ ...none, shown: 2 })
        expect(await countsOf(second)).toEqual({ ...none, shown: 1 })
        for (const id of [notShown, expired, archived]) expect(await countsOf(id)).toEqual(none)
        expect(await prisma.jobAdStatistics.count()).toBe(2)
    })

    test('counts sent at once are all counted, also the first ones', async () => {
        const ids = [await createJobAd(), await createJobAd()]
        await Promise.all(Array.from({ length: 10 }, (_, index) => countShown(index % 2 ? ids : ids.toReversed())))
        for (const id of ids) expect(await countsOf(id)).toEqual({ ...none, shown: 10 })
    }, 30_000)

    test('ids that are no ids, and too many of them, are refused whole', async () => {
        const id = await createJobAd()
        const hundred = [id, ...Array.from({ length: 99 }, (_, index) => UNKNOWN_ID + index)]
        for (const refused of [[id, -1], [id, 0], [id, 1.5], [id, 2 ** 31], [...hundred, id]]) {
            await expect(countShown(refused)).rejects.toThrow(new Smorekopp('BAD PARAMETERS', 'Feil i parametrene'))
        }
        expect(await countsOf(id)).toEqual(none)
        await countShown(hundred)
        expect(await countsOf(id)).toEqual({ ...none, shown: 1 })
    })

    test('one who may not read the lists counts nothing', async () => {
        const id = await createJobAd()
        await expect(countShown([id], visitor)).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await countsOf(id)).toEqual(none)
    })
})

describe('the page opened', () => {
    const countOpened = (countedId: number, session: AnySession = reader) =>
        jobAdOperations.countOpened({ params: { countedId }, session })

    test('goes up by one for whoever may read the ad, also a user of its company', async () => {
        const id = await createJobAd()
        await countOpened(id)
        expect(await countsOf(id)).toEqual({ ...none, opened: 1 })
        await countOpened(id, companyUser)
        expect(await countsOf(id)).toEqual({ ...none, opened: 2 })
        await expect(countOpened(id, visitor)).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await countsOf(id)).toEqual({ ...none, opened: 2 })
    })

    test('is not counted for an ad that is not active, and one that does not exist is ignored', async () => {
        for (const id of [await createExpired(), await createArchived()]) {
            await countOpened(id)
            expect(await countsOf(id)).toEqual(none)
        }
        await countOpened(UNKNOWN_ID)
        await expect(countOpened(-1)).rejects.toThrow(new Smorekopp('BAD PARAMETERS', 'Feil i parametrene'))
        expect(await prisma.jobAdStatistics.count()).toBe(0)
    })
})

describe('the press of the apply button', () => {
    const follow = ({ id, linkId }: { id: number, linkId: number }, session: AnySession = reader) =>
        jobAdOperations.followApplyLink({ implementationParams: { jobAdId: id }, params: { linkId }, session })

    test('goes up by one for each call of whoever may read the ad, also a user of its company', async () => {
        const jobAd = await createJobAdWithLink()
        await follow(jobAd)
        expect(await countsOf(jobAd.id)).toEqual({ ...none, applyClicked: 1 })
        await follow(jobAd, companyUser)
        expect(await countsOf(jobAd.id)).toEqual({ ...none, applyClicked: 2 })
    })

    test('is refused one who may not read the ad, and not counted', async () => {
        const jobAd = await createJobAdWithLink()
        const refused = [
            [visitor, 'UNAUTHENTICATED'], [member, 'UNAUTHORIZED'], [otherCompanyUser, 'UNAUTHORIZED'],
        ] as const
        for (const [session, errorCode] of refused) {
            await expect(follow(jobAd, session)).rejects.toThrow(new Smorekopp(errorCode))
        }
        expect(await prisma.jobAdStatistics.count()).toBe(0)
    })

    test('is refused with the link of another ad, and counted on neither', async () => {
        const { id } = await createJobAdWithLink()
        const { linkId } = await createJobAdWithLink()
        await expect(follow({ id, linkId })).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
        await expect(follow({ id: UNKNOWN_ID, linkId })).rejects.toThrow(new Smorekopp('NOT FOUND'))
        expect(await prisma.jobAdStatistics.count()).toBe(0)
    })

    test('is not counted for an ad that is not active or has no address', async () => {
        for (const parts of [{ applicationDeadline: yesterday }, { archived: true }, { applyLink: '' }]) {
            await follow(await createJobAdWithLink(parts))
        }
        expect(await prisma.jobAdStatistics.count()).toBe(0)
    })

    test('fails when the count does, and leaves the ad, its link and its numbers as they were', async () => {
        const jobAd = await createJobAdWithLink()
        await follow(jobAd)
        const stored = () => prisma.jobAd.findUniqueOrThrow({
            where: { id: jobAd.id },
            include: { applyLink: true, statistics: true },
        })
        const before = await stored()
        const write = jest.spyOn(prisma.jobAdStatistics, 'upsert').mockRejectedValueOnce(new Error('The database is away'))
        try {
            await expect(follow(jobAd)).rejects.toThrow(new Smorekopp('UNKNOWN ERROR'))
            expect(write).toHaveBeenCalledTimes(1)
        } finally {
            write.mockRestore()
        }
        expect(await stored()).toEqual(before)
    })
})

describe('who reads the numbers', () => {
    test('those who may edit the ad, and no one else', async () => {
        const id = await createJobAd()
        const uncounted = await createJobAd()
        await jobAdOperations.countOpened({ params: { countedId: id }, session: reader })
        const read = (session: AnySession) => jobAdOperations.readStatistics({
            params: { ids: [id, uncounted, UNKNOWN_ID] },
            session,
        })

        const statistics = await read(editor)
        expect(statistics).toHaveLength(2)
        expect(statistics).toEqual(expect.arrayContaining([
            { jobAdId: id, ...none, opened: 1 },
            { jobAdId: uncounted, ...none },
        ]))
        for (const refused of [visitor, reader]) {
            await expect(read(refused)).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        }
        for (const refused of [member, companyUser]) {
            await expect(read(refused)).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        }
    })

    test('of a bounded number of ads at a time', async () => {
        const id = await createJobAd()
        const most = [id, ...Array.from({ length: maxStatisticsPerRead - 1 }, (_, index) => UNKNOWN_ID + index)]
        const read = (ids: number[]) => jobAdOperations.readStatistics({ params: { ids }, session: editor })
        expect(await read(most)).toEqual([{ jobAdId: id, ...none }])
        await expect(read([...most, id])).rejects.toThrow(new Smorekopp('BAD PARAMETERS', 'Feil i parametrene'))
    })

    test('the reads everyone has do not carry them', async () => {
        const id = await createJobAd()
        const archivedId = await createJobAd()
        for (const countedId of [id, archivedId]) {
            await jobAdOperations.countOpened({ params: { countedId }, session: reader })
        }
        await jobAdOperations.update.internalCall({ params: { id: archivedId }, data: { archived: true } })
        await careerFrontpageHighlightOperations.create.internalCall({
            data: { eventId: null, jobAdId: id, start: yesterday, end: nextMonth },
        })

        const reads = await Promise.all([
            jobAdOperations.read({ params: { id }, session: editor }),
            jobAdOperations.readActive({ session: editor }),
            jobAdOperations.readOfCompany({ params: { companyId }, session: editor }),
            jobAdOperations.search(careerJobAdPages)({ params: { query: 'fyrvokter' }, session: editor }),
            careerFrontpageHighlightOperations.readCurrent({ session: editor }),
            jobAdOperations.readInactivePage({
                params: { paging: { page: { pageSize: 5, page: 0, cursor: null }, details: { name: null, type: null } } },
                session: editor,
            }),
        ])
        for (const read of reads) {
            const sent = JSON.stringify(read)
            expect(sent).toContain('Fyrvokter')
            expect(sent).not.toMatch(/statistics|shown|opened|applyClicked/i)
        }
    })
})

test('counting does not change the ad, and the numbers go with it', async () => {
    const id = await createJobAd()
    const updatedAt = async () => (await prisma.jobAd.findUniqueOrThrow({ where: { id } })).updatedAt
    const before = await updatedAt()
    await jobAdOperations.countShown({ params: { countedIds: [id] }, session: reader })
    await jobAdOperations.countOpened({ params: { countedId: id }, session: reader })
    expect(await updatedAt()).toEqual(before)

    expect(await prisma.jobAdStatistics.count({ where: { jobAdId: id } })).toBe(1)
    await jobAdOperations.destroy({ params: { id }, session: editor })
    expect(await prisma.jobAdStatistics.count({ where: { jobAdId: id } })).toBe(0)
})
