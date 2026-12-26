import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { prisma } from '@/prisma-pn-client-instance'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { ReactNode } from 'react'

const mockSession: AnySession = testSession({ permissions: ['FLAIR_ADMIN', 'FRONTPAGE_ADMIN'] })

// The session is read from a cookie a request has, so it is given by mocks, a link is nothing, and a pop-up is what it
// holds, which it shows only once it is opened. The pages are imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/admin' }) }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({ __esModule: true, default: () => null }))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
const loading = Promise.all([
    import('@/app/(omegaweb)/admin/flairs/page'),
    import('@/app/(omegaweb)/admin/promo/[id]/page'),
])
let flairsPage: Awaited<typeof loading>[0]['default']
let promoPage: Awaited<typeof loading>[1]['default']

beforeAll(async () => {
    const [flairs, promo] = await loading
    flairsPage = flairs.default
    promoPage = promo.default
})

describe('the form that changes an image starts from the name and the alt text of the image it changes', () => {
    test('of a flair', async () => {
        const flair = await prisma.flair.findFirstOrThrow({ orderBy: { rank: 'asc' } })
        await prisma.image.update({ where: { id: flair.imageId }, data: { name: 'Krone', alt: 'En krone av gull' } })

        const rendered = await flairsPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
        expectStartsFromTexts(rendered)
    })

    test('of a promo', async () => {
        const collection = await prisma.imageCollection.findFirstOrThrow()
        const promo = await prisma.promo.create({
            data: {
                title: 'Immball',
                text: 'Kjøp billett',
                link: '/events',
                startDate: new Date(),
                endDate: new Date(),
                image: {
                    create: {
                        type: 'SVG',
                        extOriginal: 'svg',
                        name: 'Krone',
                        alt: 'En krone av gull',
                        collection: { connect: { id: collection.id } },
                        originalFile: { create: { name: 'krone.svg', purpose: 'ORIGINAL_IMAGE', location: 'VOLUME' } },
                    },
                },
            },
        })

        const rendered = await promoPage({
            params: Promise.resolve({ id: String(promo.id) }),
            searchParams: Promise.resolve({}),
        })
        expectStartsFromTexts(rendered)
    })
})

function expectStartsFromTexts(page: ReactNode) {
    const inputs = renderToStaticMarkup(<PageTitleProvider>{page}</PageTitleProvider>).match(/<input[^>]*>/g) ?? []
    const valuesOf = (name: string) => inputs
        .filter(input => input.includes(`name="${name}"`))
        .map(input => /value="([^"]*)"/.exec(input)?.[1])

    expect(valuesOf('imageName')).toContain('Krone')
    expect(valuesOf('imageAlt')).toContain('En krone av gull')
}
