import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { userPrivateSelection } from '@/services/users/constants'
import { expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'

const mockRequest: { session: AnySession } = { session: testSession({}) }

// The session is the test's, and the push notifications of the device are no part of it. The page is imported after
// the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockRequest.session }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../src/app/_components/PushNotifications/PushDeviceSettings', () => ({
    __esModule: true,
    default: () => null,
}))
const loading = import('@/app/(omegaweb)/users/[username]/(user-pages)/notifications/page')

test('a user\'s notification settings start with "Alle varslinger" open, and each channel under it folded', async () => {
    const user = await prisma.user.create({
        data: {
            username: 'notification-settings',
            email: 'notification-settings@test.test',
            acceptedTerms: new Date(),
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })
    mockRequest.session = testSession({ user, permissions: ['USERS_USE'] })
    const { default: page } = await loading
    const rendered = await page({
        params: Promise.resolve({ username: user.username }),
        searchParams: Promise.resolve({}),
    })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    const markup = await new Response(prelude).text()

    expect(markup).toContain('<b>Alle varslinger</b>')
    expect(markup).toContain('<b>Contactor</b>')
    expect(markup).not.toContain('<b>Bedriftspresentasjoner</b>')
})
