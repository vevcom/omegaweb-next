import { textOfHtml } from '@/lib/html/textOfHtml'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { testDomainConfig } from 'tests/testDomains'
import { appHref } from '@/lib/sites/href'
import { prisma } from '@/prisma-pn-client-instance'
import { articleRelationsIncluder } from '@/cms/articles/constants'
import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals'

const mockRequest = { domain: '', path: '' }
jest.mock('next/headers', () => ({
    headers: () => Promise.resolve(new Headers({
        'x-site-domain': mockRequest.domain,
        'x-current-path': mockRequest.path,
    })),
}))
// Imported after the mock, since an import at the top is run before it.
const loading = import('@/app/sharingMetadata')

async function siteMetadataOn(domain: string, path: string) {
    const { siteMetadataOfRequest } = await loading
    Object.assign(mockRequest, { domain, path })
    return siteMetadataOfRequest()
}

beforeAll(() => DomainContext.configure(DomainConfig.parse({
    'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
    'contactor.no': { site: 'CAREERS', main: true },
    'contactor.com': { site: 'CAREERS' },
    'login.omega.ntnu.no': { auth: true },
})))
afterAll(() => DomainContext.configure(testDomainConfig))

describe('what every page of a site is shared with', () => {
    test('is given by the root layout', async () => {
        const { generateMetadata } = await import('@/app/layout')
        Object.assign(mockRequest, { domain: 'contactor.no', path: '/career/about' })
        await expect(generateMetadata()).resolves.toMatchObject({
            title: { template: '%s | Contactor NTNU' },
            alternates: { canonical: 'https://contactor.no/about' },
            openGraph: { siteName: 'Contactor NTNU' },
        })
    })

    test('a page has one canonical address, whichever domain it is asked for on', async () => {
        for (const domain of ['contactor.no', 'contactor.com', 'omega.ntnu.no']) {
            const { metadataBase, alternates, openGraph } = await siteMetadataOn(domain, '/career/job-ads?type=x')
            expect(alternates.canonical).toBe('https://contactor.no/job-ads')
            expect(openGraph).toMatchObject({ url: 'https://contactor.no/job-ads', siteName: 'Contactor NTNU' })
            expect(metadataBase.origin).toBe(`https://${domain}`)
        }
    })

    test('a site without a domain is addressed under its base path', async () => {
        const { alternates, openGraph } = await siteMetadataOn('omega.ntnu.no', '/revue/2026')
        expect(alternates.canonical).toBe('https://omega.ntnu.no/revue/2026')
        expect(openGraph.siteName).toBe('Omegarevyen')
    })

    test('a page of the domain set apart to sign in is addressed there', async () => {
        const { alternates } = await siteMetadataOn('login.omega.ntnu.no', '/career/login?callbackUrl=%2F')
        expect(alternates.canonical).toBe('https://login.omega.ntnu.no/career/login')
    })
})

describe('what a page says of itself', () => {
    const link = appHref('/news/x-1')

    test('a long description is cut after a whole word, and a short one stands', async () => {
        const { sharingMetadata } = await loading
        const describedAs = (description: string) => sharingMetadata({ title: 'Tittel', link, description }).description
        const cut = describedAs('ordene  her\n'.repeat(40))
        expect(cut).toMatch(/^(ordene her )+(ordene|ordene her)…$/)
        expect(cut?.length).toBeLessThanOrEqual(201)
        expect(describedAs('Kort.')).toBe('Kort.')
    })

    test('an empty description is left out, so that the site\'s stands', async () => {
        const { sharingMetadata } = await loading
        expect(sharingMetadata({ title: 'Tittel', link, description: '' })).not.toHaveProperty('description')
    })

    test('its address is on the main domain of the site of its link, and under the base path of one without', async () => {
        const { sharingMetadata } = await loading
        for (const [path, url] of [
            ['/news/x-1', 'https://omega.ntnu.no/news/x-1'],
            ['/career/job-ads/x-1', 'https://contactor.no/job-ads/x-1'],
            ['/revue/2026', 'https://omega.ntnu.no/revue/2026'],
        ]) {
            expect(sharingMetadata({ title: 'Tittel', link: appHref(path) }))
                .toMatchObject({ alternates: { canonical: url }, openGraph: { url } })
        }
    })

    test('the first text of an article is that of the section shown first', async () => {
        const { firstTextOf } = await loading
        const section = (order: number, contentHtml: string) => ({ order, cmsParagraph: { create: { contentHtml } } })
        const article = await prisma.article.create({
            data: {
                name: 'Rekkefølge',
                coverImage: { create: {} },
                articleSections: { create: [section(3, '<p>Sist</p>'), section(2, '<p>Først</p>'), section(1, '<p></p>')] },
            },
            include: articleRelationsIncluder,
        })
        const { articleSections } = article
        expect(firstTextOf(article)).toBe('Først')
        expect(firstTextOf({ ...article, articleSections: articleSections.toReversed() })).toBe('Først')
    })

    test('the text of html keeps words together and blocks apart, and nothing of a script', () => {
        expect(textOfHtml('<h2>Om</h2><p>Fi<b>nt</b> &amp; bra<br>her</p><script>alert(1)</script>'))
            .toBe('Om Fint & bra her')
    })
})
