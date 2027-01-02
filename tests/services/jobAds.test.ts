import { Session } from '@/auth/session/Session'
import { companySessionTokenOf, sessionTokenOf } from '@/auth/nextAuth/sessionToken'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { activeJobAdWhere, inactiveJobAdWhere, withActive } from '@/services/careers/jobAds/activity'
import { careerFrontpageHighlightOperations } from '@/services/careers/frontpage/highlights/operations'
import { careersSearchOperations } from '@/services/careers/search/operations'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { dateOfInputValue } from '@/lib/dates/dateInputValue'
import { osloDateTime } from '@/lib/dates/oslo'
import { testSession } from 'tests/utils'
import { afterEach, beforeAll, describe, expect, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'
import type { JobAdDeadlineKind } from '@/prisma-generated-pn-types'

// NOTE: This is file contains a lot of boiler plate which should be refactored to be more reusable.
// This is only the first step in wrinting our tests.

const CREATE_JOB_AD = {
    articleName: 'Vevcom Kakebaker',
    companyId: 1,
    description: 'Vevcom søker en erfaren kakebaker med kunnskap innenfor webutvikling?',
    type: 'PART_TIME' as const,
    deadlineKind: 'DATE' as const,
    applicationDeadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
}

const UPDATED_JOB_AD = {
    archived: true,
    companyId: 1,
    description: 'Vevcom søker en erfaren slaufe med kunnskap innenfor hytteturplanlegging?',
    type: 'FULL_TIME' as const,
}

const reader = testSession({ permissions: ['JOBAD_USE'] })
const editor = testSession({ permissions: ['JOBAD_USE', 'JOBAD_ADMIN'] })

beforeAll(async () => {
    // TODO: Refactor to maybe use a seed function?
    await prisma.company.create({
        data: {
            name: 'Vevcom AS',
            description: 'Vevcom AS er verdensledende innenfor webutvikling og kakebaking.',
        },
    })
})

afterEach(async () => {
    const jobAds = await prisma.jobAd.findMany()

    for (const jobAd of jobAds) {
        await jobAdOperations.destroy.internalCall({
            params: { id: jobAd.id },
        })
    }
})

describe('job ads', () => {
    test('create with unauthenticated user', async () => {
        const countBefore = await prisma.jobAd.count()

        await expect(jobAdOperations.create({
            data: CREATE_JOB_AD,
            session: Session.empty()
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        const countAfter = await prisma.jobAd.count()
        expect(countAfter).toBe(countBefore)
    })

    test('create with authorized user', async () => {
        // TODO: Refactor to make use of seeded users.
        // Not using a seeded uses here is okay for now, but some other services
        // will need to use database data of the users.
        const session = Session.fromJsObject({
            memberships: [],
            permissions: ['JOBAD_ADMIN'],
            user: null,
        })

        await jobAdOperations.create({ data: CREATE_JOB_AD, session })

        const res = await prisma.jobAd.findFirst({})
        expect(res).toMatchObject(CREATE_JOB_AD)
    })

    test('(create and then) read with unauthenticated user', async () => {
        // TODO: To avoid fragile tests, this should be refactored to use a seeded job ad.
        const createRes = await jobAdOperations.create.internalCall({
            data: CREATE_JOB_AD
        })

        await expect(jobAdOperations.read({ params: { id: createRes.id }, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })

    test('(create and then) read with authorized user', async () => {
        // TODO: To avoid fragile tests, this should be refactored to use a seeded job ad.
        const createRes = await jobAdOperations.create.internalCall({
            data: CREATE_JOB_AD
        })

        const session = Session.fromJsObject({
            memberships: [],
            permissions: ['JOBAD_USE'],
            user: null,
        })

        const readRes = await jobAdOperations.read({ params: { id: createRes.id }, session })
        expect(readRes).toMatchObject(CREATE_JOB_AD)
    })

    test('update with unauthenticated user', async () => {
        // TODO: To avoid fragile tests, this should be refactored to use a seeded job ad.
        const createRes = await jobAdOperations.create.internalCall({
            data: CREATE_JOB_AD
        })

        await expect(jobAdOperations.update({
            params: {
                id: createRes.id,
            },
            data: UPDATED_JOB_AD,
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        const res = await prisma.jobAd.findFirst({})
        expect(res).toMatchObject(CREATE_JOB_AD)
    })

    test('update with authorized user', async () => {
        // TODO: To avoid fragile tests, this should be refactored to use a seeded job ad.
        const createRes = await jobAdOperations.create.internalCall({
            data: CREATE_JOB_AD
        })

        const session = Session.fromJsObject({
            memberships: [],
            permissions: ['JOBAD_ADMIN'],
            user: null,
        })

        await jobAdOperations.update({
            params: {
                id: createRes.id,
            },
            data: UPDATED_JOB_AD,
            session,
        })

        const res = await prisma.jobAd.findFirst({})
        expect(res).toMatchObject(UPDATED_JOB_AD)
    })

    test('destroy with unauthenticated user', async () => {
        // TODO: To avoid fragile tests, this should be refactored to use a seeded job ad.
        const countBefore = await prisma.jobAd.count()

        const createRes = await jobAdOperations.create.internalCall({
            data: CREATE_JOB_AD
        })

        await expect(jobAdOperations.destroy({ params: { id: createRes.id }, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))

        const countAfter = await prisma.jobAd.count()
        expect(countAfter).toBe(countBefore + 1)
    })

    test('destroy with authorized user', async () => {
        // TODO: To avoid fragile tests, this should be refactored to use a seeded job ad.
        const countBefore = await prisma.jobAd.count()

        const createRes = await jobAdOperations.create.internalCall({
            data: CREATE_JOB_AD
        })

        const session = Session.fromJsObject({
            memberships: [],
            permissions: ['JOBAD_ADMIN'],
            user: null,
        })

        await jobAdOperations.destroy({ params: { id: createRes.id }, session })

        const countAfter = await prisma.jobAd.count()
        expect(countAfter).toBe(countBefore)
    })
})

type Deadline = {
    deadlineKind: JobAdDeadlineKind,
    applicationDeadline?: Date,
    lastActiveDay?: Date,
    archived?: boolean,
}

async function createJobAd(articleName: string, { archived = false, ...deadline }: Deadline) {
    const { id } = await jobAdOperations.create.internalCall({
        data: { articleName, companyId: 1, description: '', type: 'SUMMER_JOB', ...deadline },
    })
    if (archived) await jobAdOperations.update.internalCall({ params: { id }, data: { archived } })
    return id
}

describe('whether a job ad is active', () => {
    // The tenth of July in Oslo, whose last moment is still the tenth in UTC, and the moment after.
    const lastMomentOfTheDay = new Date('2026-07-10T21:59:59.999Z')
    const dayAfter = new Date('2026-07-10T22:00:00Z')
    const morningOfTheDay = new Date('2026-07-10T06:00:00Z')
    const midnightUtc = new Date('2026-07-10T00:00:00Z')

    const alike = (active: boolean) => ({ amongActive: active, amongInactive: !active, onTheAd: active })

    const cases: { name: string, deadline: Deadline, onTheDay: boolean, after: boolean }[] = [
        {
            name: 'a date, past its time of day',
            deadline: { deadlineKind: 'DATE', applicationDeadline: morningOfTheDay },
            onTheDay: true,
            after: false,
        },
        {
            name: 'a date, archived',
            deadline: { deadlineKind: 'DATE', applicationDeadline: new Date('2026-08-01T00:00:00Z'), archived: true },
            onTheDay: false,
            after: false,
        },
        ...(['AS_SOON_AS_POSSIBLE', 'ROLLING'] as const).flatMap(deadlineKind => [
            { name: `${deadlineKind} with no last day`, deadline: { deadlineKind }, onTheDay: true, after: true },
            {
                name: `${deadlineKind} with a last day`,
                deadline: { deadlineKind, lastActiveDay: midnightUtc },
                onTheDay: true,
                after: false,
            },
            {
                name: `${deadlineKind}, archived`,
                deadline: { deadlineKind, archived: true },
                onTheDay: false,
                after: false,
            },
        ]),
    ]

    test.each(cases)('$name', async ({ deadline, onTheDay, after }) => {
        const id = await createJobAd('Fyrvokter', deadline)
        expect(await activeByEveryMeans(id, lastMomentOfTheDay)).toEqual(alike(onTheDay))
        expect(await activeByEveryMeans(id, dayAfter)).toEqual(alike(after))
    })

    // Midnight in Oslo is 23:00 in UTC in the winter and 22:00 in the summer, and the clocks change at 01:00 in UTC.
    test.each([
        { when: 'in the winter', day: '2026-01-10', starts: '2026-01-09T23:00:00Z', ends: '2026-01-10T23:00:00Z' },
        { when: 'in the summer', day: '2026-07-10', starts: '2026-07-09T22:00:00Z', ends: '2026-07-10T22:00:00Z' },
        { when: 'of 23 hours', day: '2026-03-29', starts: '2026-03-28T23:00:00Z', ends: '2026-03-29T22:00:00Z' },
        { when: 'of 25 hours', day: '2026-10-25', starts: '2026-10-24T22:00:00Z', ends: '2026-10-25T23:00:00Z' },
    ])('a day picked $when is stored as its midnight in UTC, and lasts the Norwegian day', async ({ day, starts, ends }) => {
        const id = await createJobAd('Fyrvokter', { deadlineKind: 'DATE', applicationDeadline: dateOfInputValue(day) })
        const { applicationDeadline } = await prisma.jobAd.findUniqueOrThrow({ where: { id } })
        expect(applicationDeadline).toEqual(new Date(`${day}T00:00:00.000Z`))

        const end = new Date(ends)
        expect(await activeByEveryMeans(id, new Date(starts))).toEqual(alike(true))
        expect(await activeByEveryMeans(id, new Date(end.getTime() - 1))).toEqual(alike(true))
        expect(await activeByEveryMeans(id, end)).toEqual(alike(false))
    })

    test.each([
        { time: '00:30', stored: '2026-07-09T22:30:00Z' },
        { time: '23:30', stored: '2026-07-10T21:30:00Z' },
    ])('a deadline stored with the time $time in Oslo expires at the end of its day there', async ({ stored }) => {
        const id = await createJobAd('Fyrvokter', { deadlineKind: 'DATE', applicationDeadline: new Date(stored) })
        expect(await activeByEveryMeans(id, lastMomentOfTheDay)).toEqual(alike(true))
        expect(await activeByEveryMeans(id, dayAfter)).toEqual(alike(false))
    })

    test('one of the date kind that has lost its date is inactive, and in the archive', async () => {
        const id = await createJobAd('Fyrvokter', { deadlineKind: 'DATE', applicationDeadline: morningOfTheDay })
        await prisma.jobAd.update({ where: { id }, data: { applicationDeadline: null } })
        expect(await activeByEveryMeans(id, morningOfTheDay)).toEqual(alike(false))
    })

    async function activeByEveryMeans(id: number, now: Date) {
        const [jobAd, amongActive, amongInactive] = await Promise.all([
            prisma.jobAd.findUniqueOrThrow({ where: { id } }),
            prisma.jobAd.count({ where: { id, ...activeJobAdWhere(now) } }),
            prisma.jobAd.count({ where: { id, ...inactiveJobAdWhere(now) } }),
        ])
        return {
            amongActive: amongActive === 1,
            amongInactive: amongInactive === 1,
            onTheAd: withActive(jobAd, now).active,
        }
    }
})

describe('the lists of job ads by whether they are active', () => {
    const today = osloDateTime(new Date()).startOf('day')
    const yesterday = today.minus({ days: 1 }).toJSDate()

    async function createOneOfEach() {
        const inactive = [
            await createJobAd('Fristest utløpt', { deadlineKind: 'DATE', applicationDeadline: yesterday }),
            await createJobAd('Fristest skjult dag', { deadlineKind: 'ROLLING', lastActiveDay: yesterday }),
            await createJobAd('Fristest arkivert', { deadlineKind: 'ROLLING', archived: true }),
        ]
        const active = [
            await createJobAd('Fristest i dag', { deadlineKind: 'DATE', applicationDeadline: today.toJSDate() }),
            await createJobAd('Fristest snarest', { deadlineKind: 'AS_SOON_AS_POSSIBLE' }),
            await createJobAd('Fristest løpende', { deadlineKind: 'ROLLING', lastActiveDay: today.toJSDate() }),
        ]
        return { active, inactive }
    }

    const readArchivePage = (after?: { id: number }) => jobAdOperations.readInactivePage({
        params: {
            paging: {
                page: after ? { pageSize: 2, page: 1, cursor: { id: after.id } } : { pageSize: 2, page: 0, cursor: null },
                details: { name: null, type: null },
            },
        },
        session: reader,
    })

    test('the current ones are the active', async () => {
        const { active } = await createOneOfEach()
        const jobAds = await jobAdOperations.readActive({ session: reader })
        expect(jobAds.map(jobAd => jobAd.id).sort()).toEqual(active.sort())
        expect(jobAds.every(jobAd => jobAd.active)).toBe(true)
    })

    test('the archive is the inactive, each once over its pages', async () => {
        const { inactive } = await createOneOfEach()
        const first = await readArchivePage()
        expect(first).toHaveLength(2)
        const second = await readArchivePage(first[1])
        expect([...first, ...second].map(jobAd => jobAd.id)).toEqual(inactive)
        expect([...first, ...second].some(jobAd => jobAd.active)).toBe(false)
    })

    test('the search has the active first, also under a limit, and says which are expired', async () => {
        const { active } = await createOneOfEach()
        const search = async (query: string, category?: 'jobAds') => (await careersSearchOperations.searchAll({
            params: { query, category },
            session: reader,
        })).flatMap(section => section.results)

        const all = await search('fristest', 'jobAds')
        expect(all.map(result => result.sublabel?.endsWith('(utløpt)'))).toEqual([false, false, false, true, true, true])

        const { rows } = await jobAdOperations.search(careerJobAdPages)({
            params: { query: 'fristest', limit: 3 },
            session: reader,
        })
        expect(rows.map(row => row.id).sort()).toEqual(active.sort())
    })

    test('no read but the editors\' tells the last active day', async () => {
        const lastActiveDay = today.plus({ days: 3 }).toJSDate()
        const id = await createJobAd('Fristest skjult', { deadlineKind: 'ROLLING', lastActiveDay })
        const archivedId = await createJobAd('Fristest gammel', { deadlineKind: 'ROLLING', lastActiveDay, archived: true })
        await careerFrontpageHighlightOperations.create.internalCall({
            data: { eventId: null, jobAdId: id, start: yesterday, end: lastActiveDay },
        })

        const highlights = await careerFrontpageHighlightOperations.readCurrent({ session: reader })
        expect(highlights.map(highlight => highlight.jobAd?.id)).toEqual([id])

        const read = await Promise.all([
            jobAdOperations.read({ params: { id }, session: reader }),
            jobAdOperations.readActive({ session: reader }),
            jobAdOperations.readOfCompany({ params: { companyId: 1 }, session: reader }),
            readArchivePage(),
            jobAdOperations.search(careerJobAdPages)({ params: { query: 'fristest' }, session: reader }),
        ])
        expect(JSON.stringify(read)).toContain(`"id":${archivedId}`)
        expect(JSON.stringify([...read, highlights])).not.toContain('lastActiveDay')

        expect(await jobAdOperations.readLastActiveDay({ params: { id }, session: editor })).toEqual(lastActiveDay)
        await expect(jobAdOperations.readLastActiveDay({ params: { id }, session: reader }))
            .rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })
})

describe('the deadline and the apply link that are saved', () => {
    test('a date kind without a date is refused, in both forms', async () => {
        const data = { articleName: 'Fyrvokter', companyId: 1, description: '', type: 'FULL_TIME' as const }
        await expect(jobAdOperations.create({ data: { ...data, deadlineKind: 'DATE' }, session: editor }))
            .rejects.toThrow()
        const id = await createJobAd('Fyrvokter', { deadlineKind: 'ROLLING' })
        await expect(jobAdOperations.update({ params: { id }, data: { deadlineKind: 'DATE' }, session: editor }))
            .rejects.toThrow()
        await expect(jobAdOperations.update({ params: { id }, data: { lastActiveDay: new Date() }, session: editor }))
            .rejects.toThrow()
    })

    test('only the date of the kind is kept, and one left out is cleared', async () => {
        const date = new Date('2026-07-10T12:00:00Z')
        const id = await createJobAd('Fyrvokter', { deadlineKind: 'DATE', applicationDeadline: date, lastActiveDay: date })
        const stored = () => prisma.jobAd.findUniqueOrThrow({
            where: { id },
            select: { applicationDeadline: true, lastActiveDay: true },
        })
        expect(await stored()).toEqual({ applicationDeadline: date, lastActiveDay: null })

        const update = (data: { deadlineKind: 'ROLLING', lastActiveDay?: Date, applicationDeadline?: Date }) =>
            jobAdOperations.update({ params: { id }, data, session: editor })
        await update({ deadlineKind: 'ROLLING', lastActiveDay: date, applicationDeadline: date })
        expect(await stored()).toEqual({ applicationDeadline: null, lastActiveDay: date })
        await update({ deadlineKind: 'ROLLING' })
        expect(await stored()).toEqual({ applicationDeadline: null, lastActiveDay: null })
    })
})

describe('the apply link', () => {
    const update = (jobAdId: number, linkId: number, session: AnySession, url = 'https://example.com/jobb') =>
        jobAdOperations.updateApplyLink({ implementationParams: { jobAdId }, params: { linkId }, data: { url }, session })
    const urlOf = async (id: number) => (await prisma.cmsLink.findUniqueOrThrow({ where: { id } })).url

    test('is made with the ad, with no address, and gone with it', async () => {
        const { id, applyLinkId } = await jobAdOperations.create.internalCall({ data: CREATE_JOB_AD })
        expect((await jobAdOperations.read({ params: { id }, session: reader })).applyLink)
            .toMatchObject({ id: applyLinkId, text: 'Søk på stillingen', url: '' })

        await jobAdOperations.destroy({ params: { id }, session: editor })
        expect(await prisma.cmsLink.count({ where: { id: applyLinkId } })).toBe(0)
    })

    test('that cannot be destroyed keeps its ad', async () => {
        const { id, applyLinkId } = await jobAdOperations.create.internalCall({ data: CREATE_JOB_AD })
        const special = await prisma.cmsLink.findFirstOrThrow({ where: { special: { not: null } } })
        await prisma.jobAd.update({ where: { id }, data: { applyLinkId: special.id } })
        await expect(jobAdOperations.destroy({ params: { id }, session: editor }))
            .rejects.toMatchObject({ errorCode: 'BAD PARAMETERS' })
        expect(await prisma.jobAd.count({ where: { id } })).toBe(1)
        await prisma.jobAd.update({ where: { id }, data: { applyLinkId } })
    })

    test('is changed by those who may update the ad, and no one else', async () => {
        const { id, applyLinkId, companyId } = await jobAdOperations.create.internalCall({ data: CREATE_JOB_AD })
        const { id: otherCompanyId } = await prisma.company.create({ data: { name: 'Nabobedriften', description: '' } })
        const refused = [
            [Session.empty(), 'UNAUTHENTICATED'],
            [reader, 'UNAUTHENTICATED'],
            [testSession({ user: (await memberSession()).user, permissions: ['JOBAD_USE'] }), 'UNAUTHORIZED'],
            [await companySession(otherCompanyId), 'UNAUTHORIZED'],
            [await companySession(companyId), 'UNAUTHORIZED'],
        ] as const
        for (const [session, errorCode] of refused) {
            await expect(update(id, applyLinkId, session)).rejects.toThrow(new Smorekopp(errorCode))
            await expect(jobAdOperations.update({ params: { id }, data: { location: 'Oslo' }, session }))
                .rejects.toThrow(new Smorekopp(errorCode))
        }
        expect(await urlOf(applyLinkId)).toBe('')

        await update(id, applyLinkId, editor)
        expect(await urlOf(applyLinkId)).toBe('https://example.com/jobb')
    })

    test('leads out of the site alone', async () => {
        const { id, applyLinkId } = await jobAdOperations.create.internalCall({ data: CREATE_JOB_AD })
        await expect(update(id, applyLinkId, editor, '/events')).rejects.toMatchObject({ errorCode: 'BAD DATA' })
        expect(await urlOf(applyLinkId)).toBe('')
    })

    test('of another ad is refused', async () => {
        const { id } = await jobAdOperations.create.internalCall({ data: CREATE_JOB_AD })
        const other = await jobAdOperations.create.internalCall({ data: CREATE_JOB_AD })
        await expect(update(id, other.applyLinkId, editor)).rejects.toMatchObject({ errorCode: 'DISSALLOWED' })
        expect(await urlOf(other.applyLinkId)).toBe('')
    })
})

async function memberSession() {
    const { id } = await prisma.user.create({
        data: {
            username: 'lenke-bruker',
            email: 'lenke-bruker@example.com',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })
    return Session.fromToken(await sessionTokenOf(id, 'credentials'))
}

async function companySession(companyId: number) {
    const { id } = await prisma.companyUser.create({
        data: {
            companyId,
            email: `lenke-${companyId}@example.com`,
            firstname: 'Kari',
            lastname: 'Nordmann',
            credentials: { create: { passwordHash: 'not a hash anyone can match' } },
        },
    })
    return Session.fromToken(await companySessionTokenOf(id))
}
