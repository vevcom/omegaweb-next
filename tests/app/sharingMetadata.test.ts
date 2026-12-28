import { textOfHtml } from '@/lib/html/textOfHtml'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { testDomainConfig } from 'tests/testDomains'
import { appHref } from '@/lib/sites/href'
import { prisma } from '@/prisma-pn-client-instance'
import { articleRelationsIncluder } from '@/cms/articles/constants'
import { createImageWithJpeg } from 'tests/imageCollections'
import { afterAll, beforeAll, describe, expect, jest, test } from '@jest/globals'
import type { PageMetadata } from '@/app/sharingMetadata'
import type { ExpandedImage } from '@/services/images/subservice/types'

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

async function metadataOn(domain: string, path: string, page: PageMetadata) {
    const { metadataOfPage } = await loading
    Object.assign(mockRequest, { domain, path })
    return metadataOfPage(page)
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

    test('its title alone is what it is shared with, over what is its site\'s', async () => {
        const metadata = await metadataOn('contactor.no', '/career/about', { title: 'Om oss' })
        expect(metadata).toMatchObject({
            title: 'Om oss',
            alternates: { canonical: 'https://contactor.no/about' },
            openGraph: {
                title: 'Om oss',
                siteName: 'Contactor NTNU',
                type: 'website',
                url: 'https://contactor.no/about',
                images: { url: '/icon-512.png' },
            },
        })
    })

    test('its link and kind become its address and type, and are not given to Next', async () => {
        const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', link, kind: 'article' })
        const url = 'https://omega.ntnu.no/news/x-1'
        expect(metadata).toMatchObject({ alternates: { canonical: url }, openGraph: { type: 'article', url } })
        expect(metadata).not.toHaveProperty('link')
        expect(metadata).not.toHaveProperty('kind')
    })

    test('its own Open Graph and alternates win over what is made', async () => {
        const metadata = await metadataOn('omega.ntnu.no', '/news/1', {
            title: 'Tittel',
            link,
            alternates: { canonical: 'https://omega.ntnu.no/egen' },
            openGraph: { title: 'Egen tittel', siteName: 'Eget navn', url: 'https://omega.ntnu.no/egen' },
        })
        expect(metadata).toMatchObject({
            title: 'Tittel',
            alternates: { canonical: 'https://omega.ntnu.no/egen' },
            openGraph: {
                title: 'Egen tittel',
                siteName: 'Eget navn',
                url: 'https://omega.ntnu.no/egen',
                locale: 'nb_NO',
            },
        })
    })

    describe('with a picture', () => {
        const picturePath = '/store/images/shared-picture.jpeg'
        let image: ExpandedImage
        beforeAll(async () => {
            image = await createImageWithJpeg('shared-picture')
        })

        test('it is shared with the jpeg on a large card, and the picture is not given to Next', async () => {
            const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', link, image })
            expect(metadata.openGraph?.images).toEqual({
                url: `https://omega.ntnu.no${picturePath}`, width: 1200, height: 800, alt: 'shared-picture',
            })
            expect(metadata.twitter).toEqual({ card: 'summary_large_image' })
            expect(metadata).not.toHaveProperty('image')
        })

        test('the address of the picture is on the domain of the page\'s own, whichever it is read on', async () => {
            for (const [path, origin] of [
                ['/career/job-ads/x-1', 'https://contactor.no'],
                ['/revue/2026', 'https://omega.ntnu.no'],
            ]) {
                for (const domain of ['omega.ntnu.no', 'contactor.com']) {
                    await expect(metadataOn(domain, path, { title: 'Tittel', link: appHref(path), image })).resolves
                        .toMatchObject({ openGraph: { images: { url: `${origin}${picturePath}` } } })
                }
            }
        })

        test('the site\'s own stands on a small card while there is no jpeg to show', async () => {
            const { processedFiles } = image
            const withoutJpeg = processedFiles && { ...processedFiles, fsLocationJpeg: null }
            const pictures: PageMetadata['image'][] = [
                undefined,
                null,
                { ...image, processedFiles: null },
                { ...image, processedFiles: withoutJpeg },
                { ...image, type: 'SVG' },
            ]
            for (const picture of pictures) {
                const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', link, image: picture })
                expect(metadata.openGraph?.images).toMatchObject({ url: '/icon-512.png' })
                // The root layout's, a small card, stands where a page has none.
                expect(metadata).not.toHaveProperty('twitter')
                expect(metadata).not.toHaveProperty('image')
            }
            await expect(siteMetadataOn('omega.ntnu.no', '/news/1')).resolves
                .toMatchObject({ twitter: { card: 'summary' } })
        })

        const sharedWithSize = (widthJpeg: number | null, heightJpeg: number | null) => {
            const processedFiles = image.processedFiles && { ...image.processedFiles, widthJpeg, heightJpeg }
            const sized = { ...image, processedFiles }
            return metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', link, image: sized })
        }

        test('one just wide enough is on a large card', async () => {
            await expect(sharedWithSize(600, 599)).resolves.toMatchObject({ twitter: { card: 'summary_large_image' } })
        })

        test.each([
            ['one pixel too narrow', 599, 400],
            ['square', 1200, 1200],
            ['upright', 800, 1200],
            ['of no known width', null, 800],
            ['of no known height', 1200, null],
        ])('one that is %s is still shared, on a small card', async (_, width, height) => {
            const metadata = await sharedWithSize(width, height)
            expect(metadata.twitter).toEqual({ card: 'summary' })
            expect(metadata.openGraph?.images).toEqual({
                url: `https://omega.ntnu.no${picturePath}`,
                width: width ?? undefined,
                height: height ?? undefined,
                alt: 'shared-picture',
            })
        })

        test('its own Open Graph images win over it', async () => {
            const images = 'https://omega.ntnu.no/eget.png'
            const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', image, openGraph: { images } })
            expect(metadata.openGraph?.images).toBe(images)
            expect(metadata).not.toHaveProperty('twitter')
        })

        test('its own card wins over the large one', async () => {
            const twitter = { card: 'summary' } as const
            const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', image, twitter })
            expect(metadata.twitter).toEqual(twitter)
            expect(metadata.openGraph?.images).toMatchObject({ url: `https://omega.ntnu.no${picturePath}` })
        })
    })

    test('whatever else it says is passed on', async () => {
        const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', robots: { index: false } })
        expect(metadata.robots).toEqual({ index: false })
    })

    test('a long description is cut after a whole word, and a short one stands', async () => {
        const describedAs = async (description: string) => {
            const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', description })
            expect(metadata.openGraph?.description).toBe(metadata.description)
            return metadata.description
        }
        const cut = await describedAs('ordene  her\n'.repeat(40))
        expect(cut).toMatch(/^(ordene her )+(ordene|ordene her)…$/)
        expect(cut?.length).toBeLessThanOrEqual(201)
        await expect(describedAs('Kort.')).resolves.toBe('Kort.')
    })

    test('an empty description is left out, so that the site\'s stands', async () => {
        for (const description of ['', ' ', null]) {
            const metadata = await metadataOn('omega.ntnu.no', '/news/1', { title: 'Tittel', link, description })
            expect(metadata).not.toHaveProperty('description')
            expect(metadata.openGraph).not.toHaveProperty('description')
        }
    })

    test('its address is on the main domain of the site of its link, and under the base path of one without', async () => {
        for (const [path, url] of [
            ['/news/x-1', 'https://omega.ntnu.no/news/x-1'],
            ['/career/job-ads/x-1', 'https://contactor.no/job-ads/x-1'],
            ['/revue/2026', 'https://omega.ntnu.no/revue/2026'],
        ]) {
            await expect(metadataOn('omega.ntnu.no', '/', { title: 'Tittel', link: appHref(path) })).resolves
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
