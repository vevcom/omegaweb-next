import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { EditModeContext } from '@/contexts/EditMode'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { prisma } from '@/prisma-pn-client-instance'
import { expandedOmbulIncluder } from '@/services/ombul/constants'
import { committeeOperations } from '@/services/groups/committees/operations'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { ReactNode } from 'react'

const mockSession: AnySession = testSession({
    permissions: [
        'FLAIR_ADMIN', 'FRONTPAGE_ADMIN', 'OMBUL_ADMIN',
        'COMMITTEE_ADMIN', 'COMMITTEE_USE', 'OMEGA_ORDER_USE', 'USERS_USE',
    ],
})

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
    import('@/app/(omegaweb)/committees/[shortName]/admin/page'),
    import('@/app/(omegaweb)/ombul/[...yearAndName]/OmbulAdmin'),
])
let flairsPage: Awaited<typeof loading>[0]['default']
let promoPage: Awaited<typeof loading>[1]['default']
let committeePage: Awaited<typeof loading>[2]['default']
let OmbulAdmin: Awaited<typeof loading>[3]['default']

beforeAll(async () => {
    const [flairs, promo, committee, ombul] = await loading
    flairsPage = flairs.default
    promoPage = promo.default
    committeePage = committee.default
    OmbulAdmin = ombul.default
})

describe('the form that changes an image starts from the name and the alt text of the image it changes', () => {
    test('of a flair', async () => {
        const flair = await prisma.flair.findFirstOrThrow({ orderBy: { rank: 'asc' } })
        await prisma.image.update({ where: { id: flair.imageId }, data: { name: 'Krone', alt: 'En krone av gull' } })

        const rendered = await flairsPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
        expectStartsFromTexts(rendered)
    })

    test('of a promo', async () => {
        const promo = await prisma.promo.create({
            data: {
                title: 'Immball',
                text: 'Kjøp billett',
                link: '/events',
                startDate: new Date(),
                endDate: new Date(),
                image: { connect: { id: await createImage('promo') } },
            },
        })

        const rendered = await promoPage({
            params: Promise.resolve({ id: String(promo.id) }),
            searchParams: Promise.resolve({}),
        })
        expectStartsFromTexts(rendered)
    })

    test('of an ombul', async () => {
        const ombul = await prisma.ombul.create({
            data: {
                name: 'Julenummeret',
                year: 2026,
                issueNumber: 1,
                paragraph: { create: {} },
                file: { create: { name: 'julenummeret.pdf', purpose: 'OMBUL', location: 'VOLUME' } },
                coverImage: { connect: { id: await createImage('ombul') } },
            },
            include: expandedOmbulIncluder,
        })

        expectStartsFromTexts(<OmbulAdmin ombul={ombul} />)
    })

    test('of a committee, but not from the texts of the default logo one without a logo shows', async () => {
        const { id } = await committeeOperations.create.internalCall({
            data: { name: 'Kronekomiteen', shortName: 'kronkom' },
        })
        const rendered = () => committeePage({
            params: Promise.resolve({ shortName: 'kronkom' }),
            searchParams: Promise.resolve({}),
        })
        expect(textsIn(await rendered())).toEqual({ names: [''], alts: [''] })

        await prisma.committee.update({ where: { id }, data: { logoImageId: await createImage('committee') } })
        expectStartsFromTexts(await rendered())
    })
})

function expectStartsFromTexts(page: ReactNode) {
    const { names, alts } = textsIn(page)
    expect(names).toContain('Krone')
    expect(alts).toContain('En krone av gull')
}

function textsIn(page: ReactNode) {
    const markup = renderToStaticMarkup(<PageTitleProvider><InEditMode>{page}</InEditMode></PageTitleProvider>)
    const inputs = markup.match(/<input[^>]*>/g) ?? []
    const valuesOf = (name: string) => inputs
        .filter(input => input.includes(`name="${name}"`))
        .map(input => /value="([^"]*)"/.exec(input)?.[1] ?? '')
    return { names: valuesOf('imageName'), alts: valuesOf('imageAlt') }
}

async function createImage(owner: string) {
    const collection = await prisma.imageCollection.findFirstOrThrow()
    const image = await prisma.image.create({
        data: {
            type: 'SVG',
            extOriginal: 'svg',
            name: 'Krone',
            alt: 'En krone av gull',
            collection: { connect: { id: collection.id } },
            originalFile: { create: { name: `krone-${owner}.svg`, purpose: 'ORIGINAL_IMAGE', location: 'VOLUME' } },
        },
    })
    return image.id
}

function InEditMode({ children }: { children: ReactNode }) {
    return <EditModeContext.Provider value={{
        editMode: true,
        setEditMode: () => undefined,
        somethingToEdit: true,
        addEditableContent: () => undefined,
        removeEditableContent: () => undefined,
    }}>{children}</EditModeContext.Provider>
}
