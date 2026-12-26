import { inRender } from 'tests/app/serverRender'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { LocalCache } from '@/lib/localCache'
import { MapSharedCache, SHARED_CACHE_TIME_LIMIT_MS, SharedCache } from '@/lib/sharedCache'
import { prisma } from '@/prisma-pn-client-instance'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { eventOperations } from '@/services/events/operations'
import { newsOperations } from '@/services/news/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { permissionOperations } from '@/services/permissions/operations'
import { revueOperations } from '@/services/revue/operations'
import { revueGroupOperations } from '@/services/revue/groups/operations'
import { Smorekopp } from '@/services/error'
import { defaultRevuePalette } from '@/app/(revue)/_lib/revueTheme'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { activeMembersOf, testSession } from 'tests/utils'
import { testDomainConfig } from 'tests/testDomains'
import { withAdminClient } from 'tests/testDatabase'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import type { Permission } from '@/prisma-generated-pn-types'

const mockRequest = { domain: '', path: '' }
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers({
        'x-site-domain': mockRequest.domain,
        'x-current-path': mockRequest.path,
    })),
}))
// Whoever asks may read everything, which the sitemap must not go by.
const mockSession = testSession({
    permissions: ['JOBAD_USE', 'COMPANY_USE', 'NEWS_ADMIN', 'ARTICLE_CATEGORY_ADMIN', 'EVENT_ADMIN', 'COMMITTEE_USE'],
})
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
// Imported after the mocks.
const loading = Promise.all([import('@/app/sitemap'), import('@/app/robots')])

const everySiteOnItsOwn = DomainConfig.parse({
    'omega.ntnu.no': { site: 'OMEGAWEB', main: true, aliases: ['www.omega.ntnu.no'] },
    'contactor.no': { site: 'CAREERS', main: true },
    'contactor.com': { site: 'CAREERS' },
    'login.omega.ntnu.no': { auth: true },
})
const revueOnItsOwn = DomainConfig.parse({
    'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
    'revyen.no': { site: 'REVUE', main: true },
})
const day = 24 * 60 * 60 * 1000

async function sitemapOn(domain: string) {
    const [{ default: sitemap }] = await loading
    Object.assign(mockRequest, { domain, path: '/sitemap.xml' })
    return sitemap()
}

async function addressesOn(domain: string) {
    return (await sitemapOn(domain)).map(({ url }) => url)
}

async function robotsOn(domain: string) {
    const [, { default: robots }] = await loading
    Object.assign(mockRequest, { domain, path: '/robots.txt' })
    const { rules, sitemap } = await robots()
    const [{ disallow = [], ...rule }] = [rules].flat()
    return { ...rule, disallow: [disallow].flat(), sitemap }
}

async function letVisitorsHave(permissions: Permission[]) {
    await prisma.defaultPermission.deleteMany()
    await prisma.defaultPermission.createMany({ data: permissions.map(permission => ({ permission })) })
}

const ids = {
    group: 0, company: 0, active: 0, expired: 0, archived: 0,
    news: 0, oldNews: 0, draft: 0, hiddenNews: 0, article: 0, hiddenArticle: 0,
}

beforeAll(async () => {
    const { order } = await omegaOrderOperations.readCurrent.internalCall({})
    const { id: groupId } = await prisma.group.create({
        data: { groupType: 'MANUAL_GROUP', order, manualGroup: { create: { name: 'seo', shortName: 'seo' } } },
    })
    ids.group = groupId
    const others = [{ conditions: [activeMembersOf(groupId)] }]

    await prisma.company.deleteMany()
    const company = await prisma.company.create({ data: { name: 'Kake & Co', description: '' } })
    ids.company = company.id
    const jobAdOf = async (articleName: string) => (await jobAdOperations.create.internalCall({
        data: { articleName, companyId: company.id, description: '', type: 'FULL_TIME', deadlineKind: 'ROLLING' },
    })).id
    ids.active = await jobAdOf('Aktiv æ&ø')
    ids.expired = await jobAdOf('Utgått')
    ids.archived = await jobAdOf('Arkivert')
    await prisma.jobAd.update({
        where: { id: ids.expired },
        data: { deadlineKind: 'DATE', applicationDeadline: new Date(Date.now() - 2 * day) },
    })
    await prisma.jobAd.update({ where: { id: ids.archived }, data: { archived: true } })

    const newsOf = async (
        name: string,
        { published = true, regular = [], endDateTime }: {
            published?: boolean,
            regular?: typeof others,
            endDateTime?: Date,
        } = {},
    ) => {
        const { id } = await newsOperations.create.internalCall({
            data: {
                name,
                description: '',
                visibilityAdminRequirements: others,
                visibilityRegularRequirements: regular,
            },
        })
        await prisma.newsArticle.update({ where: { id }, data: { published, endDateTime } })
        return id
    }
    ids.news = await newsOf('Nytt')
    ids.oldNews = await newsOf('Gammelt', { endDateTime: new Date(Date.now() - day) })
    ids.draft = await newsOf('Utkast', { published: false })
    ids.hiddenNews = await newsOf('Skjult', { regular: others })

    const articleOf = async (category: string, regular: typeof others) => {
        const { id } = await articleCategoryOperations.create.internalCall({
            data: {
                name: category,
                description: '',
                visibilityAdminRequirements: others,
                visibilityRegularRequirements: regular,
            },
        })
        const article = await prisma.article.create({
            data: { name: 'Om oss', coverImage: { create: {} }, articleCategory: { connect: { id } } },
        })
        return article.id
    }
    ids.article = await articleOf('om & omega', [])
    ids.hiddenArticle = await articleOf('hemmelig', others)

    for (const year of [2024, 2025]) {
        const { id: revueId } = await revueOperations.create.internalCall({
            data: { year, name: `Revyen ${year}`, ...defaultRevuePalette },
        })
        await revueGroupOperations.create.internalCall({
            params: { revueId },
            data: { type: 'REVUE_SUB_GROUP', name: `Band ${year}` },
        })
    }

    await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'COMPANY_PRESENTATION', name: 'Bedpres', visibilityAdminRequirements: others },
    })
    await prisma.event.updateMany({ data: { published: true } })
})

beforeEach(async () => {
    DomainContext.configure(everySiteOnItsOwn)
    await letVisitorsHave(['JOBAD_USE', 'COMPANY_USE'])
})
afterEach(() => {
    SharedCache.stopForProcess()
    jest.restoreAllMocks()
})
afterAll(() => DomainContext.configure(testDomainConfig))

describe('the sitemap', () => {
    test('of the career site holds its pages, on its main domain', async () => {
        expect((await addressesOn('contactor.no')).toSorted()).toEqual([
            '/', '/about', '/companies', `/companies/kake-%26-co-${ids.company}`, '/job-ads',
            `/job-ads/aktiv-%c3%a6%26%c3%b8-${ids.active}`, '/terms',
        ].map(path => `https://contactor.no${path}`).toSorted())
    })

    test('of Omega\'s main domain holds its pages, and those of a site with no domain under its base path', async () => {
        const addresses = await addressesOn('omega.ntnu.no')
        expect(addresses).toEqual(expect.arrayContaining([
            '/', '/terms', '/news', '/news/archive', '/articles', '/job-ads', '/cabin', '/new-student',
            `/news/nytt-${ids.news}`, `/news/gammelt-${ids.oldNews}`, `/articles/om%20%26%20omega/om-oss-${ids.article}`,
            '/revue', '/revue/terms', '/revue/2024', '/revue/2025',
        ].map(path => `https://omega.ntnu.no${path}`)))
        expect(addresses.filter(address => !address.startsWith('https://omega.ntnu.no/'))).toEqual([])
        expect(addresses.filter(address => /\/career|\/job-ads\/|\/companies/.test(address))).toEqual([])
        expect(new Set(addresses).size).toBe(addresses.length)
    })

    test('of Omega\'s domain holds the career site\'s pages when that has no domain', async () => {
        DomainContext.configure(testDomainConfig)
        await expect(addressesOn('omega.ntnu.no')).resolves.toEqual(expect.arrayContaining([
            'https://omega.ntnu.no/career',
            `https://omega.ntnu.no/career/companies/kake-%26-co-${ids.company}`,
        ]))
    })

    test('of the revue site holds each revue, and not the pages of their groups', async () => {
        DomainContext.configure(revueOnItsOwn)
        expect((await addressesOn('revyen.no')).toSorted())
            .toEqual(['', '2024', '2025', 'terms'].map(path => `https://revyen.no/${path}`))
        expect((await addressesOn('omega.ntnu.no')).filter(address => address.includes('/revue'))).toEqual([])
    })

    test.each(['contactor.com', 'login.omega.ntnu.no', 'www.omega.ntnu.no', 'ukjent.no'])(
        'of %s, where no page has its canonical address, is empty',
        domain => expect(sitemapOn(domain)).resolves.toEqual([]),
    )

    test('leaves out what a visitor may not read, whoever asks, and every ad that is not active', async () => {
        const addresses = [...await addressesOn('omega.ntnu.no'), ...await addressesOn('contactor.no')]
        for (const path of [
            `utg%c3%a5tt-${ids.expired}`, `arkivert-${ids.archived}`, `utkast-${ids.draft}`, `skjult-${ids.hiddenNews}`,
            `hemmelig/om-oss-${ids.hiddenArticle}`, '/committees',
        ]) expect(addresses.filter(address => address.endsWith(path))).toEqual([])

        await letVisitorsHave([])
        await expect(addressesOn('contactor.no')).resolves
            .toEqual(['', 'terms', 'about'].map(path => `https://contactor.no/${path}`))
    })

    test('holds a list once a visitor may read it', async () => {
        await letVisitorsHave(['COMMITTEE_USE'])
        await expect(addressesOn('omega.ntnu.no')).resolves.toContain('https://omega.ntnu.no/committees')
    })

    test('holds no events', async () => {
        const addresses = [...await addressesOn('omega.ntnu.no'), ...await addressesOn('contactor.no')]
        expect(addresses.filter(address => /event|presentation|interview|bedpres/.test(address))).toEqual([])
    })

    test('has the addresses the pages name as their own', async () => {
        const searchParams = Promise.resolve({})
        const propsOf = (nameAndId: string) => ({ params: Promise.resolve({ nameAndId }), searchParams })
        const [{ jobAdPage }, companyPage, newsPage, articlePage, revuePage, { serverPage }] = await Promise.all([
            import('@/pageKits/jobAds/pages/JobAdPage'),
            import('@/app/(careers)/career/companies/[nameAndId]/page'),
            import('@/app/(omegaweb)/news/[nameAndId]/page'),
            import('@/app/(omegaweb)/articles/[category]/[nameAndId]/page'),
            import('@/app/(revue)/revue/[year]/page'),
            import('@/app/ServerPage'),
        ])
        const pages = [
            await serverPage(jobAdPage(careerJobAdPages)).generateMetadata(propsOf(`x-${ids.active}`)),
            await companyPage.generateMetadata(propsOf(`x-${ids.company}`)),
            await newsPage.generateMetadata(propsOf(`x-${ids.news}`)),
            await articlePage.generateMetadata({
                params: Promise.resolve({ category: 'om & omega', nameAndId: `x-${ids.article}` }),
                searchParams,
            }),
            await revuePage.generateMetadata({ params: Promise.resolve({ year: '2025' }), searchParams }),
        ]
        const addresses = [...await addressesOn('contactor.no'), ...await addressesOn('omega.ntnu.no')]
        for (const { alternates } of pages) expect(addresses).toContain(alternates?.canonical)
    })

    test('says when an ad\'s text last changed, which a count does not change', async () => {
        const changeOf = async () => (await sitemapOn('contactor.no'))
            .find(({ url }) => url.endsWith(`-${ids.active}`))?.lastModified
        const { articleId, updatedAt } = await prisma.jobAd.findUniqueOrThrow({ where: { id: ids.active } })
        const before = await changeOf()
        await jobAdOperations.countOpened.internalCall({ params: { countedId: ids.active } })
        await expect(changeOf()).resolves.toEqual(before)

        const { cmsParagraph } = await prisma.articleSection.create({
            data: { articleId, cmsParagraph: { create: {} } },
            select: { cmsParagraph: true },
        })
        const later = new Date(updatedAt.getTime() + day)
        await prisma.cmsParagraph.update({ where: { id: cmsParagraph?.id }, data: { updatedAt: later } })
        await expect(changeOf()).resolves.toEqual(later)
    })

    test('is kept for each domain until something it was read from is written', async () => {
        MapSharedCache.beginForProcess()
        const reads = jest.spyOn(jobAdOperations, 'readActiveForSitemap')
        const first = await sitemapOn('contactor.no')
        await jobAdOperations.countOpened.internalCall({ params: { countedId: ids.active } })
        await expect(sitemapOn('contactor.no')).resolves.toEqual(first)
        await expect(sitemapOn('omega.ntnu.no')).resolves.not.toEqual(first)
        expect(reads).toHaveBeenCalledTimes(1)

        await prisma.jobAd.update({ where: { id: ids.active }, data: { archived: true } })
        await expect(addressesOn('contactor.no')).resolves.toHaveLength(first.length - 1)
        await prisma.jobAd.update({ where: { id: ids.active }, data: { archived: false } })
        await letVisitorsHave([])
        await expect(addressesOn('contactor.no')).resolves.toHaveLength(3)
    })

    test('is a minute old at most, also when the permissions of visitors were kept before it was read', async () => {
        const visitorsMayReadCompaniesUnseen = (may: boolean) => withAdminClient(client => client.query(may
            ? 'INSERT INTO "DefaultPermission" (permission) VALUES (\'COMPANY_USE\')'
            : 'DELETE FROM "DefaultPermission" WHERE permission = \'COMPANY_USE\''
        ))
        const listsCompanies = async () => (await addressesOn('contactor.no')).includes('https://contactor.no/companies')
        const startedAt = Date.now()
        const nowIs = (sinceStart: number) => jest.spyOn(Date, 'now').mockReturnValue(startedAt + sinceStart)
        const justBeforeTheLimit = SHARED_CACHE_TIME_LIMIT_MS - 1000

        await letVisitorsHave(['JOBAD_USE'])
        MapSharedCache.beginForProcess()
        nowIs(0)
        await inRender(() => LocalCache.forRender().during(async () => {
            const keptPermissions = () => permissionOperations.readDefaultPermissions.internalCall({})
            await keptPermissions()
            await visitorsMayReadCompaniesUnseen(true)

            nowIs(justBeforeTheLimit)
            await expect(keptPermissions()).resolves.not.toContain('COMPANY_USE')
            await expect(listsCompanies()).resolves.toBe(true)
        }))
        await visitorsMayReadCompaniesUnseen(false)
        nowIs(2 * justBeforeTheLimit)
        await expect(listsCompanies()).resolves.toBe(true)
        nowIs(justBeforeTheLimit + SHARED_CACHE_TIME_LIMIT_MS)
        await expect(listsCompanies()).resolves.toBe(false)
    })

    test('leaves out an article category that is deleted while it is read, and fails on any other error', async () => {
        const { id } = await articleCategoryOperations.create.internalCall({
            data: {
                name: 'kortvarig',
                description: '',
                visibilityAdminRequirements: [{ conditions: [activeMembersOf(ids.group)] }],
            },
        })
        const { readAll } = articleCategoryOperations
        jest.spyOn(articleCategoryOperations, 'readAll').mockImplementationOnce(async args => {
            const categories = await readAll(args)
            expect(categories.map(({ name }) => name)).toContain('kortvarig')
            await articleCategoryOperations.destroy.internalCall({ params: { id } })
            return categories
        })
        await expect(addressesOn('omega.ntnu.no')).resolves
            .toContain(`https://omega.ntnu.no/articles/om%20%26%20omega/om-oss-${ids.article}`)

        jest.spyOn(articleCategoryOperations, 'read').mockRejectedValueOnce(new Smorekopp('UNAUTHORIZED'))
        await expect(addressesOn('omega.ntnu.no')).rejects.toThrow(Smorekopp)
    })

    test('holds every page of a long list, and no more than it has room for', async () => {
        const companies = (count: number) => Array.from({ length: count }, (_, index) => ({
            name: `Bedrift ${count} ${index}`,
            description: '',
        }))
        await prisma.company.createMany({ data: companies(250) })
        const addresses = await addressesOn('contactor.no')
        expect(addresses.filter(address => address.includes('/companies/bedrift-'))).toHaveLength(250)
        expect(new Set(addresses).size).toBe(addresses.length)

        await prisma.company.createMany({ data: companies(2_000) })
        await expect(addressesOn('contactor.no')).resolves.toHaveLength(2_000)
        await prisma.company.deleteMany({ where: { name: { startsWith: 'Bedrift ' } } })
    })

    test('holds the old news of every page, also those written at the same time', async () => {
        await Promise.all(Array.from({ length: 150 }, (_, index) => prisma.newsArticle.create({
            data: {
                published: true,
                endDateTime: new Date(Date.now() - day),
                article: {
                    create: {
                        name: `Arkivsak ${index}`,
                        createdAt: new Date(Date.UTC(2020, 0, 1 + index % 2)),
                        coverImage: { create: {} },
                    },
                },
                visibilityAdmin: { create: {} },
                visibilityRegular: { create: {} },
            },
        })))
        const addresses = await addressesOn('omega.ntnu.no')
        expect(addresses.filter(address => address.includes('/news/arkivsak-'))).toHaveLength(150)
        expect(new Set(addresses).size).toBe(addresses.length)
        await prisma.newsArticle.deleteMany({ where: { articleName: { startsWith: 'Arkivsak ' } } })
    })
})

describe('robots.txt', () => {
    test('of a site\'s own domain has the paths as that domain serves them, and names its sitemap', async () => {
        const { disallow, ...rest } = await robotsOn('contactor.no')
        expect(rest).toEqual({ userAgent: '*', allow: '/', sitemap: 'https://contactor.no/sitemap.xml' })
        expect(disallow).toEqual(expect.arrayContaining(['/api/', '/admin', '/login', '/register', '/company-login']))
        expect(disallow.filter(path => /career|revue/.test(path))).toEqual([])
        expect(isCrawled(disallow, '/company-presentations')).toBe(true)
    })

    test('of Omega\'s domain has those of every site it serves', async () => {
        const { disallow, sitemap } = await robotsOn('omega.ntnu.no')
        expect(sitemap).toBe('https://omega.ntnu.no/sitemap.xml')
        expect(disallow).toEqual(expect.arrayContaining([
            '/admin', '/login', '/career/admin', '/career/login', '/career/company-login', '/revue/admin', '/revue/login',
        ]))
    })

    test.each(['login.omega.ntnu.no', 'ukjent.no'])('of %s, which is no site\'s, disallows everything', async domain => {
        await expect(robotsOn(domain)).resolves.toEqual({ userAgent: '*', disallow: ['/'], sitemap: undefined })
    })

    test('keeps crawlers from searches, filters and tokens, and from nothing in the sitemap', async () => {
        for (const domain of ['contactor.no', 'omega.ntnu.no']) {
            const { disallow } = await robotsOn(domain)
            for (const path of [
                '/committees?search=x', '/companies?a=b&company-name=x', '/verify-email?token=x',
                '/events?event-kinds=A,B', '/events/archive?a=b&event-tags=x',
            ]) expect(isCrawled(disallow, path)).toBe(false)
            for (const address of await addressesOn(domain)) {
                expect(isCrawled(disallow, new URL(address).pathname)).toBe(true)
            }
        }
        const { disallow } = await robotsOn('contactor.no')
        for (const path of ['/company-password', '/company-verify-email']) {
            expect(isCrawled(disallow, path)).toBe(false)
            expect(isCrawled(disallow, `${path}?token=x`)).toBe(false)
        }
    })

    test('leaves /.well-known/ open, where files for Apple and Google are served, and no sitemap lists it', async () => {
        for (const domain of ['contactor.no', 'omega.ntnu.no']) {
            const { disallow } = await robotsOn(domain)
            for (const file of ['apple-app-site-association', 'assetlinks.json']) {
                expect(isCrawled(disallow, `/.well-known/${file}`)).toBe(true)
            }
            expect((await addressesOn(domain)).filter(address => address.includes('/.well-known'))).toEqual([])
        }
    })
})

/** As a crawler reads the lines: each is the start of a path, in which `*` is anything. */
function isCrawled(disallow: string[], path: string) {
    return !disallow.some(line => new RegExp(
        `^${line.split('*').map(part => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}`
    ).test(path))
}
