import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { prisma } from '@/prisma-pn-client-instance'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'
import type { Permission } from '@/prisma-generated-pn-types'

const mockRequest: { session: AnySession } = { session: testSession({}) }

// The session is the test's. The page is imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockRequest.session }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
const loading = import('@/app/(omegaweb)/users/[username]/(user-pages)/manage/page')

const nameForm = 'Brukerinnstillinger (admin)'
const studyProgrammes = '<h2>Studieprogram</h2>'

test('the page that administrates a user shows the study programmes to one who may change them alone', async () => {
    const { username } = await prisma.user.create({
        data: {
            username: 'manage-user-page',
            email: 'manage-user-page@test.test',
            acceptedTerms: new Date(),
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })

    const forUserAdmin = await pageOf(username, ['USERS_USE', 'USERS_ADMIN'])
    expect(forUserAdmin).toContain(nameForm)
    expect(forUserAdmin).not.toContain(studyProgrammes)

    const forStudyProgrammeAdmin = await pageOf(username, ['USERS_USE', 'STUDY_PROGRAMME_USE', 'STUDY_PROGRAMME_ADMIN'])
    expect(forStudyProgrammeAdmin).not.toContain(nameForm)
    expect(forStudyProgrammeAdmin).toContain(studyProgrammes)
})

async function pageOf(username: string, permissions: Permission[]) {
    mockRequest.session = testSession({ permissions })
    const { default: page } = await loading
    const rendered = await page({ params: Promise.resolve({ username }), searchParams: Promise.resolve({}) })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    return new Response(prelude).text()
}
