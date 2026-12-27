import './siteRouter'
import './requestHeaders'
import { testSession } from 'tests/utils'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { prisma } from '@/prisma-pn-client-instance'
import { expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { ReactNode } from 'react'
import type { AnySession } from '@/auth/session/Session'

const mockSession: AnySession = testSession({ permissions: ['LICENSE_ADMIN'] })

// The session and the domain are the test's, a pop-up is its content, and what asks before a submit is its question
// and its button. The page is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(mockSession) },
}))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/'),
}))
jest.mock('../../src/app/_components/PopUp/PopUp', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
jest.mock('../../src/app/_components/UI/ConfirmedSubmit', () => ({
    __esModule: true,
    default: ({ text, askingButton }: { text?: string, askingButton: (props: object) => ReactNode }) => <>
        {askingButton({ type: 'button' })}
        <q>{text}</q>
    </>,
}))
const loadingPage = import('@/app/(omegaweb)/admin/licenses/page')

test('deleting a license asks first', async () => {
    await prisma.license.create({ data: { name: 'CC BY 4.0', link: 'https://example.com/by' } })
    const { default: Page } = await loadingPage
    const page = await Page({ params: Promise.resolve({}), searchParams: Promise.resolve({}) })
    const { prelude } = await prerender(<PageTitleProvider>{page}</PageTitleProvider>)
    const markup = await new Response(prelude).text()

    expect(markup).toMatch(/<button[^>]*type="button"[^>]*>Slett</)
    expect(markup).toContain('<q>Er du sikker på at du vil slette lisensen «CC BY 4.0»? '
        + 'Den kan da ikke lenger velges for bilder.</q>')
})
