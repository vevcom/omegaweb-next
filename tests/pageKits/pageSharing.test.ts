import 'tests/app/requestHeaders'
import { prisma } from '@/prisma-pn-client-instance'
import { Session } from '@/auth/session/Session'
import { userPrivateSelection } from '@/services/users/constants'
import { articleCategoryOperations } from '@/services/articleCategories/operations'
import { cabinArticleOperations } from '@/services/cabin/article/operations'
import { eventOperations } from '@/services/events/operations'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { newsOperations } from '@/services/news/operations'
import { newStudentOperations } from '@/services/newStudent/operations'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'
import { revueOperations } from '@/services/revue/operations'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { createImageWithJpeg } from 'tests/imageCollections'
import { activeMembersOf, testSession } from 'tests/utils'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { Metadata } from 'next'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const mockRequest: { session: AnySession } = { session: Session.empty() }
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
// The pages are imported after the mocks.
const loading = Promise.all([
    import('@/pageKits/events/pages/EventPage'),
    import('@/pageKits/jobAds/pages/JobAdPage'),
    import('@/app/(careers)/career/companies/[nameAndId]/page'),
    import('@/app/(omegaweb)/news/[nameAndId]/page'),
    import('@/app/(omegaweb)/articles/[category]/[nameAndId]/page'),
    import('@/app/ServerPage'),
])

const SECRET = 'Hemmelig'
const pageKinds = ['event', 'job ad', 'company', 'news article', 'article'] as const
type PageKind = typeof pageKinds[number]

const permissionOf = {
    event: 'EVENT_ADMIN',
    'job ad': 'JOBAD_USE',
    company: 'COMPANY_USE',
    'news article': 'NEWS_ADMIN',
    article: 'ARTICLE_CATEGORY_ADMIN',
} as const satisfies Record<PageKind, Permission>

const descriptionOf = {
    event: `${SECRET} arrangement`,
    'job ad': `${SECRET} stilling`,
    company: `${SECRET} bedrift`,
    'news article': `${SECRET} nyhet`,
    article: `${SECRET} tekst`,
} as const satisfies Record<PageKind, string>

let metadataOf: Record<PageKind, (nameAndId?: string) => Promise<Metadata>>
let pathOf: Record<PageKind, string>
let member: (permissions: Permission[]) => AnySession
/** What a page is shared with when its thing has the picture of these tests. */
const picture = {
    openGraph: { images: { url: 'https://omega.ntnu.no/store/images/page-cover.jpeg', width: 1200, height: 800 } },
    twitter: { card: 'summary_large_image' },
}

let imageId: number
let jobAdId: number
let companyId: number
let others: { conditions: ReturnType<typeof activeMembersOf>[] }[]

beforeAll(async () => {
    const user = await prisma.user.create({
        data: {
            username: 'page-sharing',
            email: 'page-sharing@test.test',
            acceptedTerms: new Date(),
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    member = permissions => testSession({ user, permissions })

    const { order } = await omegaOrderOperations.readCurrent.internalCall({})
    const { id: groupId } = await prisma.group.create({
        data: {
            groupType: 'MANUAL_GROUP',
            order,
            manualGroup: { create: { name: 'page-sharing', shortName: 'page-sharing' } },
        },
    })
    others = [{ conditions: [activeMembersOf(groupId)] }]

    imageId = (await createImageWithJpeg('page-cover')).id
    const { id: logoImageId } = await createImageWithJpeg('page-logo')

    const company = await prisma.company.create({
        data: { name: SECRET, description: descriptionOf.company, logoImageId },
    })
    companyId = company.id
    const jobAd = await jobAdOperations.create.internalCall({
        data: {
            articleName: SECRET,
            companyId: company.id,
            description: descriptionOf['job ad'],
            type: 'FULL_TIME',
            deadlineKind: 'ROLLING',
        },
    })
    jobAdId = jobAd.id
    const event = await eventOperations.create.internalCall({
        params: {},
        data: { kind: 'ORDINARY', name: SECRET, visibilityAdminRequirements: others },
    })
    await prisma.event.update({
        where: { id: event.id },
        data: { paragraph: { update: { contentHtml: `<p>${descriptionOf.event}</p>` } } },
    })
    const news = await newsOperations.create.internalCall({
        data: {
            name: SECRET,
            description: descriptionOf['news article'],
            visibilityAdminRequirements: others,
            visibilityRegularRequirements: others,
        },
    })
    const category = await articleCategoryOperations.create.internalCall({
        data: {
            name: 'hemmelig kategori',
            description: '',
            visibilityAdminRequirements: others,
            visibilityRegularRequirements: others,
        },
    })
    const article = await prisma.article.create({
        data: {
            name: SECRET,
            coverImage: { create: {} },
            articleCategory: { connect: { id: category.id } },
            articleSections: { create: sectionSaying(descriptionOf.article) },
        },
    })

    await prisma.cmsImage.updateMany({
        where: { OR: [{ event: { id: event.id } }, { coverImageforArticle: { name: SECRET } }] },
        data: { imageId },
    })

    const [{ eventPage }, { jobAdPage }, companyPage, newsPage, articlePage, { serverPage }] = await loading
    const searchParams = Promise.resolve({})
    const propsOf = (nameAndId: string) => ({ params: Promise.resolve({ nameAndId }), searchParams })
    metadataOf = {
        event: (uri = `x-${event.id}`) => serverPage(eventPage(omegaEventPages)).generateMetadata(propsOf(uri)),
        'job ad': (uri = `x-${jobAd.id}`) => serverPage(jobAdPage(careerJobAdPages)).generateMetadata(propsOf(uri)),
        company: (uri = `x-${company.id}`) => companyPage.generateMetadata(propsOf(uri)),
        'news article': (uri = `x-${news.id}`) => newsPage.generateMetadata(propsOf(uri)),
        article: (uri = `x-${article.id}`) => articlePage.generateMetadata({
            params: Promise.resolve({ category: category.name, nameAndId: uri }),
            searchParams,
        }),
    }
    pathOf = {
        event: `/events/hemmelig-${event.id}`,
        'job ad': `/career/job-ads/hemmelig-${jobAd.id}`,
        company: `/career/companies/hemmelig-${company.id}`,
        'news article': `/news/hemmelig-${news.id}`,
        article: `/articles/hemmelig%20kategori/hemmelig-${article.id}`,
    }
})

describe.each(pageKinds)('the page of one %s', pageKind => {
    test('is shared with what it is about, over what is the site\'s, by one who may read it', async () => {
        mockRequest.session = member([permissionOf[pageKind]])
        await expect(metadataOf[pageKind]()).resolves.toMatchObject({
            title: SECRET,
            description: descriptionOf[pageKind],
            openGraph: { title: SECRET, description: descriptionOf[pageKind], siteName: 'Sct. Omega Broderskab' },
        })
    })

    test('names one address, however the one asked for is spelled', async () => {
        mockRequest.session = member([permissionOf[pageKind]])
        const url = `https://omega.ntnu.no${pathOf[pageKind]}`
        const [id] = /\d+$/.exec(url) ?? []
        for (const spelling of [`hemmelig-${id}`, `ny-tittel-${id}`, `X-${id}`, id]) {
            await expect(metadataOf[pageKind](spelling)).resolves
                .toMatchObject({ alternates: { canonical: url }, openGraph: { url } })
        }
    })

    test('says nothing of it to one who may not', async () => {
        mockRequest.session = member([])
        await expect(metadataOf[pageKind]()).resolves.toEqual({ title: 'Feil' })
        mockRequest.session = Session.empty()
        await expect(metadataOf[pageKind]()).rejects.toThrow('NEXT_REDIRECT')
    })
})

test.each(['event', 'job ad', 'news article', 'article'] as const)('one %s is shared with its cover', async pageKind => {
    mockRequest.session = member([permissionOf[pageKind]])
    await expect(metadataOf[pageKind]()).resolves.toMatchObject(picture)
})

test('no logo is shared: a company and a job ad without a cover have the site\'s picture', async () => {
    const jobAd = await jobAdOperations.create.internalCall({
        data: { articleName: 'Uten forside', companyId, description: '', type: 'FULL_TIME', deadlineKind: 'ROLLING' },
    })
    mockRequest.session = member(['JOBAD_USE', 'COMPANY_USE'])
    for (const metadata of [await metadataOf.company(), await metadataOf['job ad'](`x-${jobAd.id}`)]) {
        expect(metadata.openGraph?.images).toMatchObject({ url: '/icon-512.png' })
        expect(metadata).not.toHaveProperty('twitter')
    }
})

test('a job ad that is not active is kept out of search results, and one that is active is not', async () => {
    mockRequest.session = member(['JOBAD_USE'])
    await expect(metadataOf['job ad']()).resolves.not.toHaveProperty('robots')
    await prisma.jobAd.update({ where: { id: jobAdId }, data: { archived: true } })
    await expect(metadataOf['job ad']()).resolves.toMatchObject({ robots: { index: false } })
})

test('a job ad is shared as an article', async () => {
    mockRequest.session = member(['JOBAD_USE'])
    await expect(metadataOf['job ad']()).resolves.toMatchObject({ openGraph: { type: 'article' } })
})

test('the page of the cabin is shared as an article, with its first text, its cover and its own address', async () => {
    const { generateMetadata } = await import('@/app/(omegaweb)/cabin/page')
    const { id } = await cabinArticleOperations.read.internalCall({})
    await prisma.article.update({
        where: { id },
        data: {
            articleSections: { deleteMany: {}, create: sectionSaying('Hytta i marka') },
            coverImage: { update: { imageId } },
        },
    })
    const url = 'https://omega.ntnu.no/cabin'
    const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) }
    await expect(generateMetadata(props)).resolves.toMatchObject({
        ...picture,
        description: 'Hytta i marka',
        alternates: { canonical: url },
        openGraph: { ...picture.openGraph, type: 'article', url },
    })
})

test('the page for new students is shared with its cover', async () => {
    const { generateMetadata } = await import('@/app/(omegaweb)/new-student/page')
    const { id } = await newStudentOperations.read.internalCall({})
    await prisma.article.update({ where: { id }, data: { coverImage: { update: { imageId } } } })
    const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) }
    await expect(generateMetadata(props)).resolves.toMatchObject(picture)
})

test('the page of a revue names its own address and is shared with its cover', async () => {
    const { generateMetadata } = await import('@/app/(revue)/revue/[year]/page')
    const colour = '#123456'
    const { articleId } = await revueOperations.create.internalCall({
        data: {
            name: 'Delt revy',
            year: 1987,
            themeBackground: colour,
            themePrimary: colour,
            themeSecondary: colour,
            themeAccent: colour,
        },
    })
    await prisma.article.update({ where: { id: articleId }, data: { coverImage: { update: { imageId } } } })
    const url = 'https://omega.ntnu.no/revue/1987'
    const props = { params: Promise.resolve({ year: '1987' }), searchParams: Promise.resolve({}) }
    await expect(generateMetadata(props)).resolves
        .toMatchObject({ ...picture, alternates: { canonical: url }, openGraph: { ...picture.openGraph, url } })
})

test('a page that gives a title alone is shared with it', async () => {
    const { jobAdsPage } = await import('@/pageKits/jobAds/pages/JobAdsPage')
    const [, , , , , { serverPage }] = await loading
    mockRequest.session = member(['JOBAD_USE'])
    const props = { params: Promise.resolve({}), searchParams: Promise.resolve({}) }
    await expect(serverPage(jobAdsPage(omegaJobAdPages)).generateMetadata(props)).resolves
        .toMatchObject({ title: 'Jobbannonser', openGraph: { title: 'Jobbannonser', siteName: 'Sct. Omega Broderskab' } })
})

describe('on Omega\'s site', () => {
    const searchParams = Promise.resolve({})

    test('a job ad names its page on the career site', async () => {
        const [, { jobAdPage }, , , , { serverPage }] = await loading
        mockRequest.session = member(['JOBAD_USE'])
        const props = { params: Promise.resolve({ nameAndId: `x-${jobAdId}` }), searchParams }
        await expect(serverPage(jobAdPage(omegaJobAdPages)).generateMetadata(props)).resolves
            .toMatchObject({ alternates: { canonical: `https://omega.ntnu.no${pathOf['job ad']}` } })
    })

    test.each([
        ['COMPANY_PRESENTATION', '/career/company-presentations'],
        ['SPEED_INTERVIEW', '/career/speed-interviews'],
    ] as const)('an event of the kind %s names its page under %s', async (kind, mountPath) => {
        const [{ eventPage }, , , , , { serverPage }] = await loading
        mockRequest.session = member(['EVENT_ADMIN'])
        const { id } = await eventOperations.create.internalCall({
            params: {},
            data: { kind, companyId, name: SECRET, visibilityAdminRequirements: others },
        })
        const url = `https://omega.ntnu.no${mountPath}/hemmelig-${id}`
        const props = { params: Promise.resolve({ nameAndId: `x-${id}` }), searchParams }
        await expect(serverPage(eventPage(omegaEventPages)).generateMetadata(props)).resolves
            .toMatchObject({ alternates: { canonical: url }, openGraph: { url } })
    })
})

function sectionSaying(text: string) {
    return { order: 1, cmsParagraph: { create: { contentHtml: `<p>${text}</p>` } } }
}
