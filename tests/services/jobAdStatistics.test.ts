import { GET as applyRoute, HEAD as applyRouteHead } from '@/app/api/job-ads/[id]/apply/route'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { ServerSession } from '@/auth/session/ServerSession'
import { Session } from '@/auth/session/Session'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { osloDateTime } from '@/lib/dates/oslo'
import logger from '@/lib/logger'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { careerFrontpageHighlightOperations } from '@/services/careers/frontpage/highlights/operations'
import { maxStatisticsPerRead } from '@/services/careers/jobAds/constants'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { Smorekopp } from '@/services/error'
import { testDomainConfig } from 'tests/testDomains'
import { testSession } from 'tests/utils'
import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { NextRequest } from 'next/server'
import type { AnySession } from '@/auth/session/Session'

const APPLY_LINK = 'https://jobb.example.com/stilling?id=1&kilde=omega'
const CAREER_SITE = 'https://contactor.no'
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

async function createJobAd({ applyLink = APPLY_LINK, applicationDeadline = nextMonth, archived = false }: {
    applyLink?: string,
    applicationDeadline?: Date,
    archived?: boolean,
} = {}) {
    const { id } = await jobAdOperations.create.internalCall({
        data: {
            articleName: 'Fyrvokter',
            companyId,
            description: '',
            type: 'FULL_TIME',
            deadlineKind: 'DATE',
            applicationDeadline,
            applyLink,
        },
    })
    if (archived) await jobAdOperations.update.internalCall({ params: { id }, data: { archived } })
    return id
}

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
    })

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

describe('the click on the apply button', () => {
    const countApplyClick = (countedId: number, session: AnySession) =>
        jobAdOperations.countApplyClick({ params: { countedId }, session })

    test('is counted for a user of the ad\'s company, and refused one of another company', async () => {
        const id = await createJobAd()
        expect(await jobAdOperations.readApplyLink({ params: { countedId: id }, session: companyUser })).toBe(APPLY_LINK)
        expect(await countsOf(id)).toEqual(none)
        expect(await countApplyClick(id, companyUser)).toBe(APPLY_LINK)
        expect(await countsOf(id)).toEqual({ ...none, applyClicked: 1 })
        const refused = [[otherCompanyUser, 'UNAUTHORIZED'], [visitor, 'UNAUTHENTICATED']] as const
        for (const [session, errorCode] of refused) {
            await expect(countApplyClick(id, session)).rejects.toThrow(new Smorekopp(errorCode))
            await expect(jobAdOperations.readApplyLink({ params: { countedId: id }, session }))
                .rejects.toThrow(new Smorekopp(errorCode))
        }
        expect(await countsOf(id)).toEqual({ ...none, applyClicked: 1 })
    })
})

describe('the address of the apply button', () => {
    let session: jest.SpiedFunction<typeof ServerSession.fromNextAuth>

    beforeAll(() => {
        DomainContext.configure(DomainConfig.parse({
            'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
            'contactor.no': { site: 'CAREERS', main: true },
        }))
        session = jest.spyOn(ServerSession, 'fromNextAuth').mockImplementation(() => Promise.resolve(reader))
    })
    afterAll(() => {
        session.mockRestore()
        DomainContext.configure(testDomainConfig)
    })

    async function press(id: number | string, { origin = CAREER_SITE, query = '', headers = {}, method = 'GET' }: {
        origin?: string,
        method?: 'GET' | 'HEAD',
        query?: string,
        headers?: Record<string, string>,
    } = {}) {
        const request = new NextRequest(`${origin}/api/job-ads/${id}/apply${query}`, {
            method,
            headers: { host: new URL(origin).host, ...headers },
        })
        const route = method === 'HEAD' ? applyRouteHead : applyRoute
        const response = await route(request, { params: Promise.resolve({ id: String(id) }) })
        return { status: response.status, location: response.headers.get('location') }
    }

    test('counts the click and goes to the stored link', async () => {
        const id = await createJobAd()
        expect(await press(id)).toEqual({ status: 307, location: APPLY_LINK })
        expect(await countsOf(id)).toEqual({ ...none, applyClicked: 1 })
    })

    test('a HEAD and a page fetched ahead are sent the same way, and counted as nothing', async () => {
        const id = await createJobAd()
        const expired = await createExpired()
        const uncountedRequests: Parameters<typeof press>[1][] = [
            { method: 'HEAD' },
            { headers: { 'sec-purpose': 'prefetch' } },
            { headers: { 'sec-purpose': 'prefetch;prerender' } },
            { headers: { purpose: 'prefetch' } },
        ]
        for (const uncounted of uncountedRequests) {
            expect(await press(id, uncounted)).toEqual({ status: 307, location: APPLY_LINK })
            expect(await press(expired, uncounted))
                .toEqual({ status: 307, location: `${CAREER_SITE}/job-ads/${expired}` })
        }
        expect(await countsOf(id)).toEqual(none)
    })

    test('a count that fails is logged, and the link is followed all the same', async () => {
        const id = await createJobAd()
        const failure = new Error('The database is away')
        const write = jest.spyOn(prisma.jobAdStatistics, 'upsert').mockRejectedValueOnce(failure)
        const logged = jest.spyOn(logger, 'error').mockImplementation(() => logger)
        try {
            expect(await press(id)).toEqual({ status: 307, location: APPLY_LINK })
            expect(write).toHaveBeenCalledTimes(1)
            expect(logged.mock.calls).toEqual([[expect.stringContaining(`job ad ${id}`), { error: failure }]])
        } finally {
            write.mockRestore()
            logged.mockRestore()
        }
        expect(await countsOf(id)).toEqual(none)
    })

    test('nothing in the query or the headers changes where it goes', async () => {
        const evil = 'https://evil.example'
        const query = `?next=${evil}&url=${evil}&applyLink=${evil}&callbackUrl=${evil}&id=1`
        const headers = { referer: `${evil}/`, origin: evil, 'x-forwarded-host': 'evil.example' }
        expect(await press(await createJobAd(), { query, headers })).toEqual({ status: 307, location: APPLY_LINK })
        const expired = await createExpired()
        expect(await press(expired, { query, headers }))
            .toEqual({ status: 307, location: `${CAREER_SITE}/job-ads/${expired}` })
    })

    test('without a link to follow it goes to the ad\'s page on the same site, and counts nothing', async () => {
        const withoutLink = await createJobAd({ applyLink: '' })
        for (const id of [withoutLink, await createExpired(), await createArchived(), UNKNOWN_ID]) {
            expect(await press(id)).toEqual({ status: 307, location: `${CAREER_SITE}/job-ads/${id}` })
            expect(await press(id, { origin: 'https://omega.ntnu.no' }))
                .toEqual({ status: 307, location: `https://omega.ntnu.no/job-ads/${id}` })
        }
        expect(await prisma.jobAdStatistics.count()).toBe(0)
    })

    test('one who may not read the ad is sent to its page and not told the link', async () => {
        const id = await createJobAd()
        session.mockResolvedValueOnce(visitor)
        expect(await press(id)).toEqual({ status: 307, location: `${CAREER_SITE}/job-ads/${id}` })
        expect(await countsOf(id)).toEqual(none)
    })

    test('what is no id is not found', async () => {
        for (const id of ['fyrvokter', '-1', '1.5', '99999999999', 'https://evil.example']) {
            expect(await press(id)).toEqual({ status: 404, location: null })
        }
        const id = await createJobAd()
        for (const spelling of [`0x${id.toString(16)}`, `${id}.0`, `${id}e0`, ` ${id}`, `${id}\n`, `+${id}`]) {
            expect(await press(spelling)).toEqual({ status: 404, location: null })
        }
        expect(await countsOf(id)).toEqual(none)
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
