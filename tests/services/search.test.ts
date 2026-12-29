import { createAdministrators } from 'tests/eventSetup'
import { prisma } from '@/prisma-pn-client-instance'
import { ServiceError, Smorekopp } from '@/services/error'
import { omegawebSearchOperations } from '@/services/omegawebSearch/operations'
import { careersSearchOperations } from '@/services/careers/search/operations'
import { eventOperations } from '@/services/events/operations'
import { eventQuotaOperations } from '@/services/events/quotas/operations'
import { eventVariantOperations } from '@/services/events/variants/operations'
import { newsOperations } from '@/services/news/operations'
import { companyOperations } from '@/services/careers/companies/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { omegaJobAdRoutes } from '@/app/(omegaweb)/job-ads/routes'
import { careerJobAdRoutes } from '@/app/(careers)/career/job-ads/routes'
import { omegaEventLinks } from '@/app/(omegaweb)/events/links'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { companyPresentationLinks } from '@/app/(careers)/career/company-presentations/links'
import { omegawebSearchCategories } from '@/services/omegawebSearch/constants'
import { categorySearchContract, searchContract } from '@/services/search/contract'
import { implementSearchAll, implementSearchOperation } from '@/services/search/implement'
import { appHref } from '@/lib/sites/href'
import { defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { Require } from '@/auth/authorizer/Require'
import { companyPresentationPages } from '@/app/(careers)/career/company-presentations/config'
import { speedInterviewLinks } from '@/app/(careers)/career/speed-interviews/links'
import { testSession, activeMembersOf } from 'tests/utils'
import { beforeAll, describe, expect, test } from '@jest/globals'
import type { Session, SessionMaybeUser } from '@/auth/session/Session'
import type { MembershipFiltered } from '@/services/groups/types'
import type { EventKind } from '@/prisma-generated-pn-types'

const COMPANY_NAME = 'Søketest Bedrift AS'
const OTHER_COMPANY_NAME = 'Søketest Konsern AS'
const JOB_AD_NAME = 'Søketest Stilling'

const guardedContract = defineContract('searchTest', {
    searchAll: searchContract.searchAll.implement({ authorizer: Require.permission('LEDGER_ADMIN') }),
    handsCallerOn: { authorizer: Require.nothing() },
})

let currentOrder: number
let memberGroup: number
let jobAdId: number

const sessionOf = (permissions: Parameters<typeof Session.fromJsObject>[0]['permissions']) =>
    testSession({ user: null, permissions, memberships: [] })

/** An active member of `memberGroup`, holding no permissions at all. */
const sessionInMemberGroup = () => {
    const memberships: MembershipFiltered[] = [{ groupId: memberGroup, order: currentOrder, active: true, admin: false }]
    return testSession({ user: null, permissions: [], memberships })
}

beforeAll(async () => {
    const [company] = await Promise.all([COMPANY_NAME, OTHER_COMPANY_NAME].map(name => prisma.company.create({
        data: { name, description: 'En bedrift å søke etter.' },
    })))
    const jobAd = await jobAdOperations.create.internalCall({
        data: {
            companyId: company.id,
            articleName: JOB_AD_NAME,
            description: 'En stilling å søke etter.',
            type: 'PART_TIME',
            applicationDeadline: new Date(),
            rollingDueDate: false,
        },
    })
    jobAdId = jobAd.id

    const order = await prisma.omegaOrder.findFirstOrThrow({ orderBy: { order: 'desc' } })
    currentOrder = order.order
    const group = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order: currentOrder,
            manualGroup: { create: { name: 'search-test-group', shortName: 'search-test-group' } },
        },
    })
    memberGroup = group.id
})

describe('the search operation of a service', () => {
    test('finds every match by part of a name, ignoring case, as rows and as results', async () => {
        const { rows, searchResults } = await companyOperations.search()({
            params: { query: 'søketest' },
            session: sessionOf(['COMPANY_USE']),
        })
        expect(rows.map(company => company.name)).toEqual(
            expect.arrayContaining([COMPANY_NAME, OTHER_COMPANY_NAME])
        )
        expect(rows).toHaveLength(2)
        expect(searchResults.map(result => result.label)).toEqual(rows.map(company => company.name))
    })

    test('an empty query, blank or not, lists everything', async () => {
        const { rows } = await companyOperations.search()({
            params: { query: '  ' },
            session: sessionOf(['COMPANY_USE']),
        })
        expect(rows.map(company => company.name)).toEqual(
            expect.arrayContaining([COMPANY_NAME, OTHER_COMPANY_NAME])
        )
        expect(rows.length).toBe(await prisma.company.count())
    })

    test('the global search still needs text to search for', async () => {
        await expect(omegawebSearchOperations.searchAll({
            params: { query: '  ' },
            session: sessionOf(['COMPANY_USE']),
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    })

    test('a limit caps the matches', async () => {
        const { rows } = await companyOperations.search()({
            params: { query: 'søketest', limit: 1 },
            session: sessionOf(['COMPANY_USE']),
        })
        expect(rows).toHaveLength(1)
    })

    test('is gated by the authorizer of the service', async () => {
        await expect(companyOperations.search()({
            params: { query: 'søketest' },
            session: sessionOf([]),
        })).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
    })
})

describe('global search', () => {
    test('finds a company by part of its name, ignoring case', async () => {
        const sections = await omegawebSearchOperations.searchAll({
            params: { query: 'søketest bedrift' },
            session: sessionOf(['COMPANY_USE']),
        })
        const companies = sections.find(section => section.category === 'companies')
        expect(companies?.results.map(result => result.label)).toEqual([COMPANY_NAME])
    })

    test('leaves out the categories the session may not search', async () => {
        const sections = await omegawebSearchOperations.searchAll({
            params: { query: 'søketest' },
            session: sessionOf(['COMPANY_USE']),
        })
        const categories = sections.map(section => section.category)
        expect(categories).toContain('companies')
        expect(categories).not.toContain('users')
        expect(categories).not.toContain('committees')
        expect(categories).not.toContain('jobAds')
    })

    test('the current events can be narrowed to part of a name, ignoring case', async () => {
        const group = await prisma.group.findFirstOrThrow()
        const HOUR = 60 * 60 * 1000
        const createEvent = (name: string) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name,
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 7 * 24 * HOUR),
                eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
                canBeViewedBy: 'ALL',
                takesRegistration: false,
                waitingList: false,
                tagIds: [],
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        await createEvent('Søketest Julebord')
        await createEvent('Søketest Sommerfest')

        const events = await eventOperations.readManyCurrent.internalCall({
            params: { tags: null, kinds: ['ORDINARY'], name: 'søketest jule' },
        })
        expect(events.map(event => event.name)).toEqual(['Søketest Julebord'])
    })

    test('the current events can be narrowed to kinds', async () => {
        const group = await prisma.group.findFirstOrThrow()
        const createEvent = (name: string, kind: EventKind) => eventOperations.create.internalCall({
            params: {},
            data: { kind, name, visibilityAdminRequirements: [{ conditions: [activeMembersOf(group.id)] }] },
        })
        await createEvent('Typetest Bedpres', 'COMPANY_PRESENTATION')
        await createEvent('Typetest Fest', 'ORDINARY')

        const namesOf = async (kinds: EventKind[]) => (await eventOperations.readManyCurrent.internalCall({
            params: { tags: null, kinds, name: 'typetest' },
        })).map(event => event.name).sort()
        expect(await namesOf(['COMPANY_PRESENTATION'])).toEqual(['Typetest Bedpres'])
        expect(await namesOf(['ORDINARY', 'COMPANY_PRESENTATION'])).toEqual(['Typetest Bedpres', 'Typetest Fest'])
    })

    test('the archived events can be narrowed to kinds', async () => {
        const group = await prisma.group.findFirstOrThrow()
        const DAY = 24 * 60 * 60 * 1000
        const createEvent = (name: string, kind: EventKind) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind,
                name,
                eventStart: new Date(Date.now() - 2 * DAY),
                eventEnd: new Date(Date.now() - DAY),
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        await createEvent('Arkivtypetest Bedpres', 'COMPANY_PRESENTATION')
        await createEvent('Arkivtypetest Fest', 'ORDINARY')

        const namesOf = async (kinds: EventKind[]) => (await eventOperations.readManyArchivedPage.internalCall({
            params: {
                paging: {
                    page: { page: 0, pageSize: 12, cursor: null },
                    details: { tags: null, kinds, name: 'arkivtypetest' },
                },
            },
        })).map(event => event.name).sort()
        expect(await namesOf(['COMPANY_PRESENTATION'])).toEqual(['Arkivtypetest Bedpres'])
        expect(await namesOf(['ORDINARY'])).toEqual(['Arkivtypetest Fest'])
        expect(await namesOf(['ORDINARY', 'COMPANY_PRESENTATION'])).toEqual(['Arkivtypetest Bedpres', 'Arkivtypetest Fest'])
    })

    test('a single category the session may not search gives no sections', async () => {
        const sections = await omegawebSearchOperations.searchAll({
            params: { query: 'søketest', category: 'companies' },
            session: sessionOf([]),
        })
        expect(sections).toEqual([])
    })

    test('an internal call searches every category, whoever may', async () => {
        const params = { query: 'søketest' }
        const sections = await omegawebSearchOperations.searchAll.internalCall({ params })
        expect(sections.map(section => section.category)).toEqual(omegawebSearchCategories)
        const visitors = await omegawebSearchOperations.searchAll({ params, session: sessionOf([]) })
        expect(visitors.length).toBeLessThan(sections.length)
    })

    test('the authorizer of the site\'s own entry decides who may search at all', async () => {
        const providers = { companies: companyOperations.search() }
        const guarded = implementSearchAll(guardedContract.searchAll, { providers })
        const params = { query: 'søketest' }
        await expect(guarded({ params, session: sessionOf(['COMPANY_USE']) }))
            .rejects.toMatchObject({ errorCode: 'UNAUTHENTICATED' })
        await expect(guarded({ params, session: sessionOf(['COMPANY_USE', 'LEDGER_ADMIN']) })).resolves.toHaveLength(1)
    })

    test('an error of a category that is no refusal fails the search', async () => {
        const fails = categorySearchContract.search.implement({ authorizer: Require.nothing() })
        const { companies } = defineContract('searchTestFailing', { companies: fails })
        const failing = implementSearchOperation(companies, {
            find: () => { throw new ServiceError('NOT FOUND', 'Finnes ikke.') },
            toSearchResult: () => ({ key: '', href: appHref('/'), label: '', image: null }),
        })
        const search = implementSearchAll(guardedContract.searchAll, { providers: { companies: failing() } })
        await expect(search({ params: { query: 'søketest' }, session: sessionOf(['LEDGER_ADMIN']) }))
            .rejects.toMatchObject({ errorCode: 'NOT FOUND' })
    })

    test('an option is switched on in its own category alone, and one not declared there is refused', async () => {
        const nobody = Require.nothing()
        const { events, companies } = defineContract('searchTestOptions', {
            events: categorySearchContract.search.implement({ authorizer: nobody }),
            companies: categorySearchContract.search.implement({ authorizer: nobody }),
        })
        const given: Record<string, object> = {}
        const toSearchResult = () => ({ key: '', href: appHref('/'), label: '', image: null })
        const providers = {
            events: implementSearchOperation(events, {
                options: {
                    includeArchive: { label: '', shortLabel: '' },
                    leftOff: { label: '', shortLabel: '' },
                },
                find: ({ options }) => {
                    given.events = options
                    return []
                },
                toSearchResult,
            })(),
            companies: implementSearchOperation(companies, {
                options: { includeArchive: { label: '', shortLabel: '' } },
                find: ({ options }) => {
                    given.companies = options
                    return []
                },
                toSearchResult,
            })(),
        }
        const search = implementSearchAll(guardedContract.searchAll, { providers })
        const session = sessionOf(['LEDGER_ADMIN'])

        await search({ params: { query: 'søketest', categoryOptions: { events: ['includeArchive'] } }, session })
        expect(given).toEqual({
            events: { includeArchive: true, leftOff: false },
            companies: { includeArchive: false },
        })
        for (const categoryOptions of [{ events: ['finnesIkke'] }, { users: ['includeArchive'] }]) {
            await expect(search({ params: { query: 'søketest', categoryOptions }, session }))
                .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        }
    })

    test('a caller handed on by a body is searched for as the one it stands for', async () => {
        const handsCallerOn = defineOperation(guardedContract.handsCallerOn, {
            read: false,
            operation: ({ caller }) => omegawebSearchOperations.searchAll({ params: { query: 'søketest' }, caller }),
        })
        const session = sessionOf(['COMPANY_USE'])
        await expect(handsCallerOn({ session }))
            .resolves.toEqual(await omegawebSearchOperations.searchAll({ params: { query: 'søketest' }, session }))
    })

    test('the career site searches only the categories it has pages for', async () => {
        const session = sessionOf(['COMPANY_USE', 'JOBAD_USE', 'COMMITTEE_USE', 'USERS_USE'])
        const careers = await careersSearchOperations.searchAll({ params: { query: 'søketest' }, session })
        expect(careers.map(section => section.category).sort()).toEqual(['companies', 'events', 'jobAds'])
        expect(careers.find(section => section.category === 'companies')?.results.map(result => result.label).sort())
            .toEqual([COMPANY_NAME, OTHER_COMPANY_NAME].sort())

        const omega = await omegawebSearchOperations.searchAll({ params: { query: 'søketest' }, session })
        expect(omega.map(section => section.category)).toContain('committees')
    })

    test('the career site finds the kinds it has pages for, each linked to on the pages of its kind', async () => {
        const group = await prisma.group.findFirstOrThrow()
        const HOUR = 60 * 60 * 1000
        const createEvent = (name: string, kind: EventKind) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind,
                name,
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 7 * 24 * HOUR),
                eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
                canBeViewedBy: 'ALL',
                takesRegistration: false,
                waitingList: false,
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        const presentation = await createEvent('Søketest Bedpres', 'COMPANY_PRESENTATION')
        const speedInterview = await createEvent('Søketest Speedintervju', 'SPEED_INTERVIEW')
        await createEvent('Søketest Fest', 'ORDINARY')

        const params = { query: 'søketest', category: 'events' as const }
        const session = sessionOf(['EVENT_ADMIN'])
        const [omega, careers] = await Promise.all([
            omegawebSearchOperations.searchAll({ params, session }),
            careersSearchOperations.searchAll({ params, session }),
        ])
        const labelsOf = (sections: typeof omega) => sections[0]?.results.map(result => result.label) ?? []
        const hrefOf = (sections: typeof omega, label: string) => (
            sections[0]?.results.find(result => result.label === label)?.href
        )
        expect(labelsOf(omega)).toEqual(
            expect.arrayContaining(['Søketest Bedpres', 'Søketest Fest', 'Søketest Speedintervju'])
        )
        expect(labelsOf(careers).sort()).toEqual(['Søketest Bedpres', 'Søketest Speedintervju'])
        expect(hrefOf(careers, 'Søketest Bedpres')).toBe(companyPresentationLinks.event(presentation))
        expect(hrefOf(careers, 'Søketest Speedintervju')).toBe(speedInterviewLinks.event(speedInterview))
        expect(hrefOf(omega, 'Søketest Speedintervju')).toBe(omegaEventLinks.event(speedInterview))
        expect(omega[0]?.results.find(result => result.label === 'Søketest Bedpres')?.href)
            .toBe(omegaEventLinks.event(presentation))
    })

    test('finds the events of the archive only when asked for them too', async () => {
        const DAY = 24 * 60 * 60 * 1000
        const visibilityAdminRequirements = await createAdministrators('archive-search-admins')
        const createEvent = (name: string, eventStart: number, eventEnd: number) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'COMPANY_PRESENTATION',
                name,
                eventStart: new Date(eventStart),
                eventEnd: new Date(eventEnd),
                visibilityAdminRequirements,
            },
        })
        await createEvent('Arkivsøk i fjor', Date.now() - 365 * DAY, Date.now() - 364 * DAY)
        await createEvent('Arkivsøk under veis', Date.now() - DAY, Date.now() + DAY)
        await createEvent('Arkivsøk neste uke', Date.now() + 7 * DAY, Date.now() + 8 * DAY)

        const session = sessionOf(['EVENT_ADMIN'])
        for (const { searchAll } of [omegawebSearchOperations, careersSearchOperations]) {
            const found = async (params: { category?: 'events', categoryOptions?: { events: string[] } }) => (
                await searchAll({ params: { query: 'arkivsøk', ...params }, session })
            ).find(section => section.category === 'events')?.results.map(result => result.label)

            expect(await found({})).toEqual(['Arkivsøk neste uke', 'Arkivsøk under veis'])
            expect(await found({ category: 'events' })).toEqual(['Arkivsøk neste uke', 'Arkivsøk under veis'])
            expect(await found({ categoryOptions: { events: ['includeArchive'] } }))
                .toEqual(['Arkivsøk neste uke', 'Arkivsøk under veis', 'Arkivsøk i fjor'])
        }
    })

    test('finds an event by the name of its company, and names its kind where the pages show several', async () => {
        const company = await prisma.company.create({ data: { name: 'Firmasøk Teknikk AS', description: '' } })
        const group = await prisma.group.findFirstOrThrow()
        const createEvent = (name: string, kind: EventKind) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind,
                name,
                companyId: company.id,
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(group.id)] }],
            },
        })
        await createEvent('Kurs i skyen', 'ORDINARY')
        await createEvent('Bedpres i skyen', 'COMPANY_PRESENTATION')

        const params = { query: 'firmasøk teknikk', category: 'events' as const }
        const session = sessionOf(['EVENT_ADMIN'])
        const [omega, careers] = await Promise.all([
            omegawebSearchOperations.searchAll({ params, session }),
            careersSearchOperations.searchAll({ params, session }),
        ])
        expect(omega[0]?.results.map(result => result.label).sort()).toEqual(['Bedpres i skyen', 'Kurs i skyen'])
        expect(careers[0]?.results.map(result => result.label)).toEqual(['Bedpres i skyen'])
        expect(careers[0]?.results[0]?.sublabel).toMatch(/^Bedriftspresentasjon, Firmasøk Teknikk AS, /)
        expect(omega[0]?.results.find(result => result.label === 'Kurs i skyen')?.sublabel)
            .toMatch(/^Arrangement, Firmasøk Teknikk AS, /)

        const { searchResults } = await eventOperations.search([companyPresentationPages])({ params, session })
        expect(searchResults.map(result => result.sublabel)).toEqual([expect.stringMatching(/^Firmasøk Teknikk AS, /)])
    })

    test('job ad results link to the job ad pages of the site searched', async () => {
        const params = { query: JOB_AD_NAME, category: 'jobAds' as const }
        const session = sessionOf(['JOBAD_USE'])
        const [omega, careers] = await Promise.all([
            omegawebSearchOperations.searchAll({ params, session }),
            careersSearchOperations.searchAll({ params, session }),
        ])
        const hrefOf = (sections: typeof omega) => sections[0]?.results.find(result => result.label === JOB_AD_NAME)?.href
        const jobAd = { articleName: JOB_AD_NAME, id: jobAdId }
        expect(hrefOf(omega)).toBe(omegaJobAdRoutes.jobAd(jobAd).href)
        expect(hrefOf(careers)).toBe(careerJobAdRoutes.jobAd(jobAd).href)
        expect(hrefOf(careers)).not.toBe(hrefOf(omega))
    })

    test('a category outside the site\'s search is a bad parameter', async () => {
        await expect(careersSearchOperations.searchAll({
            params: { query: 'søketest', category: 'committees' },
            session: sessionOf(['COMMITTEE_USE']),
        })).rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
    })
})

describe('search respects a provider\'s own visibility filter', () => {
    test('a restricted, published news article is found by a member, not by anyone else', async () => {
        const news = await newsOperations.create.internalCall({
            data: {
                name: 'Søketest Nyhet',
                description: 'En nyhet bare noen kan se.',
                visibilityRegularRequirements: [{ conditions: [activeMembersOf(memberGroup)] }],
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(memberGroup)] }],
            },
        })
        await newsOperations.setPublished.internalCall({ params: { id: news.id }, data: { published: true } })

        const { rows: memberRows } = await newsOperations.search()({
            params: { query: 'søketest nyhet' },
            session: sessionInMemberGroup(),
        })
        expect(memberRows.map(row => row.id)).toContain(news.id)

        const { rows: outsiderRows } = await newsOperations.search()({
            params: { query: 'søketest nyhet' },
            session: sessionOf([]),
        })
        expect(outsiderRows.map(row => row.id)).not.toContain(news.id)

        const { rows: adminRows } = await newsOperations.search()({
            params: { query: 'søketest nyhet' },
            session: sessionOf(['NEWS_ADMIN']),
        })
        expect(adminRows.map(row => row.id)).toContain(news.id)
    })

    test('a restricted, published event is found by a member, not by anyone else', async () => {
        const HOUR = 60 * 60 * 1000
        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Søketest Begrenset Arrangement',
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 7 * 24 * HOUR),
                eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
                canBeViewedBy: 'CAN_REGISTER',
                takesRegistration: false,
                waitingList: false,
                tagIds: [],
                visibilityAdminRequirements: await createAdministrators('search-admins'),
            },
        })
        const variant = await eventVariantOperations.internal.create.internalCall({
            params: { eventId: event.id },
            data: {
                name: 'Påmelding',
                registrationStart: new Date(Date.now() - HOUR),
                registrationEnd: new Date(Date.now() + 24 * HOUR),
            },
        })
        await eventQuotaOperations.internal.create.internalCall({
            params: { variantId: variant.id },
            data: {
                name: 'Medlemmer',
                places: 10,
                visibilityRequirements: [{ conditions: [activeMembersOf(memberGroup)] }],
            },
        })
        await eventOperations.setPublished.internalCall({ params: { id: event.id }, data: { published: true } })

        const { rows: memberRows } = await eventOperations.search([omegaEventPages])({
            params: { query: 'søketest begrenset' },
            session: sessionInMemberGroup(),
        })
        expect(memberRows.map(row => row.id)).toContain(event.id)

        const { rows: outsiderRows } = await eventOperations.search([omegaEventPages])({
            params: { query: 'søketest begrenset' },
            session: sessionOf([]),
        })
        expect(outsiderRows.map(row => row.id)).not.toContain(event.id)

        const { rows: adminRows } = await eventOperations.search([omegaEventPages])({
            params: { query: 'søketest begrenset' },
            session: sessionOf(['EVENT_ADMIN']),
        })
        expect(adminRows.map(row => row.id)).toContain(event.id)
    })

    test('an event found by its company is found only by those who may see it, and only when it matches', async () => {
        const HOUR = 60 * 60 * 1000
        const company = await prisma.company.create({ data: { name: 'Synlighet Selskap AS', description: '' } })
        const visibilityAdminRequirements = await createAdministrators('company-search-admins')
        const createEvent = (name: string, companyId?: number) => eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name,
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 7 * 24 * HOUR),
                eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
                canBeViewedBy: 'ALL',
                companyId,
                visibilityAdminRequirements,
            },
        })
        const published = await createEvent('Åpent med selskap', company.id)
        const unrelated = await createEvent('Åpent uten selskap')
        await createEvent('Utkast med selskap', company.id)
        await Promise.all([published, unrelated].map(event => eventOperations.setPublished.internalCall({
            params: { id: event.id },
            data: { published: true },
        })))

        const { rows } = await eventOperations.search([omegaEventPages])({
            params: { query: 'synlighet selskap' },
            session: sessionOf([]),
        })
        expect(rows.map(row => row.name)).toEqual(['Åpent med selskap'])
    })

    test('a restricted event is found by its company by a member, not by anyone else', async () => {
        const HOUR = 60 * 60 * 1000
        const company = await prisma.company.create({ data: { name: 'Medlemssøk Selskap AS', description: '' } })
        const event = await eventOperations.create.internalCall({
            params: {},
            data: {
                kind: 'ORDINARY',
                name: 'Bare for medlemmer',
                location: 'Lophtet',
                eventStart: new Date(Date.now() + 7 * 24 * HOUR),
                eventEnd: new Date(Date.now() + 7 * 24 * HOUR + 2 * HOUR),
                canBeViewedBy: 'CAN_REGISTER',
                companyId: company.id,
                visibilityAdminRequirements: await createAdministrators('company-member-search-admins'),
            },
        })
        const variant = await eventVariantOperations.internal.create.internalCall({
            params: { eventId: event.id },
            data: {
                name: 'Påmelding',
                registrationStart: new Date(Date.now() - HOUR),
                registrationEnd: new Date(Date.now() + 24 * HOUR),
            },
        })
        await eventQuotaOperations.internal.create.internalCall({
            params: { variantId: variant.id },
            data: {
                name: 'Medlemmer',
                places: 10,
                visibilityRequirements: [{ conditions: [activeMembersOf(memberGroup)] }],
            },
        })
        await eventOperations.setPublished.internalCall({ params: { id: event.id }, data: { published: true } })

        const search = (session: SessionMaybeUser) => eventOperations.search([omegaEventPages])({
            params: { query: 'medlemssøk selskap' },
            session,
        })
        expect((await search(sessionInMemberGroup())).rows.map(row => row.id)).toEqual([event.id])
        expect((await search(sessionOf([]))).rows).toEqual([])
    })
})
