import './siteRouter'
import './requestHeaders'
import { Session } from '@/auth/session/Session'
import { describe, expect, jest, test } from '@jest/globals'
import type { AnySession } from '@/auth/session/Session'

// The session is the test's. The page is imported after the mocks.
const mockRequest: { session: AnySession } = { session: Session.empty() }
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
const loading = import('@/app/(omegaweb)/users/[username]/page')

/** The error `redirect` of Next throws, which says where to. */
async function redirectOf(session: AnySession) {
    mockRequest.session = session
    const { default: page } = await loading
    return page({ params: Promise.resolve({ username: 'me' }), searchParams: Promise.resolve({}) })
}

describe('/users/me, where the login of Omega\'s site lands', () => {
    test('sends a visitor to the login', async () => {
        await expect(redirectOf(Session.empty())).rejects.toHaveProperty(
            'digest', expect.stringContaining('/api/sso/start?callbackUrl=%2Fusers%2Fme')
        )
    })

    test('sends a company user to the frontpage, and not to the login they came from', async () => {
        const companyUser = {
            id: 1,
            email: 'kari@example.com',
            firstname: 'Kari',
            lastname: 'Nordmann',
            admin: false,
            company: { id: 1, name: 'Bedrift AS' },
        }
        await expect(redirectOf(Session.fromJsObject({ user: null, companyUser, permissions: [], memberships: [] })))
            .rejects.toHaveProperty('digest', expect.stringMatching(/;\/;/))
    })
})
