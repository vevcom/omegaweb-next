import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { prisma } from '@/prisma-pn-client-instance'
import { eventOperations } from '@/services/events/operations'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

// The session and the domain are the test's. The page is imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: {
        fromNextAuth: () => Promise.resolve(
            Session.fromJsObject({ user: null, permissions: ['CABIN_ADMIN'], memberships: [] })
        ),
    },
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/'),
}))
const loading = import('@/app/(omegaweb)/admin/cabin-booking/[booking]/page')

test('the page of a cabin booking links to the page of its event', async () => {
    const { id: createdById } = await prisma.user.create({
        data: {
            username: 'hyttetur',
            email: 'hyttetur@example.com',
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: { id: true },
    })
    const event = await eventOperations.create.internalCall({
        params: { createdById },
        data: { kind: 'ORDINARY', name: 'Hyttetur' },
    })
    const booking = await prisma.booking.create({
        data: {
            type: 'EVENT',
            start: new Date('2030-01-01'),
            end: new Date('2030-01-02'),
            numberOfMembers: 0,
            numberOfNonMembers: 0,
            secret: 'hyttetur',
            eventId: event.id,
        },
    })

    const { default: page } = await loading
    const rendered = await page({
        params: Promise.resolve({ booking: `${booking.id}` }),
        searchParams: Promise.resolve({}),
    })

    expect(renderToStaticMarkup(<PageTitleProvider>{rendered}</PageTitleProvider>))
        .toContain(`href="/events/hyttetur-${event.id}"`)
}, 30_000)
