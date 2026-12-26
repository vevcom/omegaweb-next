import 'tests/app/requestHeaders'
import { careerJobAdPages } from '@/app/(careers)/career/job-ads/config'
import { omegaJobAdPages } from '@/app/(omegaweb)/job-ads/config'
import { Session } from '@/auth/session/Session'
import { jobAdServerCapabilities } from '@/capabilities/careers/jobAds/serverCapabilities'
import { prisma } from '@/prisma-pn-client-instance'
import { jobAdOperations } from '@/services/careers/jobAds/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ExpandedJobAd } from '@/services/careers/jobAds/types'

// Of the page only the posting is rendered, for a visitor. What is tested is imported after the mocks.
const mockNothing = () => ({ __esModule: true, default: () => null })
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: Session.empty() }),
}))
jest.mock('../../src/contexts/PageTitleSetter', () => mockNothing())
jest.mock('../../src/app/_components/Cms/Article/Article', () => mockNothing())
jest.mock('../../src/app/_components/JobAds/CountOpenedJobAd', () => mockNothing())
jest.mock('../../src/app/_components/JobAds/EditJobAd', () => mockNothing())
const loading = Promise.all([
    import('@/pageKits/jobAds/jobPosting'),
    import('@/pageKits/jobAds/pages/JobAdPage'),
    import('@/app/ServerPage'),
])
let jobPostingOf: Awaited<typeof loading>[0]['jobPostingOf']
let jobAdPage: Awaited<typeof loading>[1]['jobAdPage']
let serverPage: Awaited<typeof loading>[2]['serverPage']

const BREAK_OUT = '</script><script>alert(1)</script>'
const lastActiveDay = new Date('2099-05-05T10:00:00Z')

let jobAd: ExpandedJobAd
let withoutText: ExpandedJobAd

beforeAll(async () => {
    [{ jobPostingOf }, { jobAdPage }, { serverPage }] = await loading
    const company = await prisma.company.create({ data: { name: 'Stillingstest AS', description: '' } })
    const { id, articleId } = await jobAdOperations.create.internalCall({
        data: {
            articleName: 'Sommerbaker',
            companyId: company.id,
            description: 'Vises ikke på siden',
            type: 'SUMMER_JOB',
            location: 'Trondheim',
            deadlineKind: 'ROLLING',
            lastActiveDay,
        },
    })
    for (const [order, contentHtml] of [
        [1002, '<p>Søk nå</p><script>alert(1)</script>'],
        [1001, '<p>Bak og kok</p>'],
    ] as const) {
        await prisma.articleSection.create({
            data: { articleId, order, cmsParagraph: { create: { contentHtml } } },
        })
    }
    jobAd = await jobAdOperations.read.internalCall({ params: { id } })
    withoutText = { ...jobAd, article: { ...jobAd.article, articleSections: [] } }
})

describe('the job posting of an ad', () => {
    test('has what Google requires, and the company\'s website when it has one', () => {
        const posting = jobPostingOf(jobAd)
        expect(posting).toMatchObject({
            title: 'Sommerbaker',
            datePosted: jobAd.createdAt.toISOString(),
            employmentType: 'TEMPORARY',
            hiringOrganization: { name: 'Stillingstest AS' },
            jobLocation: { address: { addressLocality: 'Trondheim', addressCountry: 'NO' } },
            directApply: false,
        })
        expect(posting?.hiringOrganization.sameAs).toBeUndefined()
        const website = 'https://stillingstest.no'
        expect(jobPostingOf({ ...jobAd, company: { ...jobAd.company, website } })?.hiringOrganization.sameAs).toBe(website)
    })

    test('describes the ad with the cleaned text its page shows, in the order it shows it', () => {
        const { article } = jobAd
        const reversed = { ...article, articleSections: article.articleSections.toReversed() }
        for (const shown of [article, reversed]) {
            expect(jobPostingOf({ ...jobAd, article: shown })?.description).toBe('<p>Bak og kok</p>\n<p>Søk nå</p>')
        }
    })

    test('is valid through the whole last day of a date, and says no day for the other kinds', () => {
        const applicationDeadline = new Date('2099-06-01T10:00:00Z')
        expect(jobPostingOf({ ...jobAd, deadlineKind: 'DATE', applicationDeadline })?.validThrough)
            .toBe('2099-06-01T23:59:59.999+02:00')
        for (const deadlineKind of ['ROLLING', 'AS_SOON_AS_POSSIBLE'] as const) {
            const posting = jobPostingOf({ ...jobAd, deadlineKind })
            expect(posting?.validThrough).toBeUndefined()
            expect(JSON.stringify(posting)).not.toContain('2099')
        }
    })

    test('stands on the page of the ad on the career site, and there alone', async () => {
        expect(await postingsOnPage(jobAd)).toMatchObject([{ title: 'Sommerbaker' }])
        expect(await postingsOnPage(jobAd, omegaJobAdPages)).toEqual([])
    })

    test('is not there for an ad that is not active, nor for one without a text or a place', async () => {
        for (const without of [
            { ...jobAd, active: false },
            withoutText,
            { ...jobAd, location: null },
            { ...jobAd, location: ' ' },
        ]) {
            expect(await postingsOnPage(without)).toEqual([])
        }
    })

    test('is not ended by a text of the ad', async () => {
        const named = { ...jobAd, article: { ...jobAd.article, name: BREAK_OUT } }
        expect(await postingsOnPage(named)).toMatchObject([{ title: BREAK_OUT }])
    })
})

/** The structured data in the markup of the ad's page, each up to where a browser ends its script. */
async function postingsOnPage(shown: ExpandedJobAd, pages = careerJobAdPages): Promise<unknown[]> {
    jest.spyOn(jobAdServerCapabilities, 'read').mockResolvedValue(shown)
    const markup = renderToStaticMarkup(await serverPage(jobAdPage(pages)).page({
        params: Promise.resolve({ nameAndId: `x-${shown.id}` }),
        searchParams: Promise.resolve({}),
    }))
    return Array.from(
        markup.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g),
        ([, json]): unknown => JSON.parse(json),
    )
}
