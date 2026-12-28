import './siteRouter'
import './requestHeaders'
import { careerLinks } from '@/app/(careers)/links'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { generateResetPasswordJWT } from '@/services/accountFlows/tokens'
import { expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'

// The session and the domain are the test's, and the forms are not shown for a link that does not count. The page is
// imported after the mocks.
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: { fromNextAuth: () => Promise.resolve(Session.empty()) },
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('omega.ntnu.no', '/'),
}))
jest.mock('../../src/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents', () => ({}))
const loading = import('@/app/(careers)/career/(company-auth)/company-password/page')

test('a link for choosing a password that does not count leads to where a company user gets a new one', async () => {
    const { default: Page } = await loading
    const expired = generateResetPasswordJWT('companyresetpassword', 1, 'kari@example.com', -60)
    const page = await Page({ params: Promise.resolve({}), searchParams: Promise.resolve({ token: expired }) })
    const { prelude } = await prerender(<PageTitleProvider>{page}</PageTitleProvider>)
    const markup = await new Response(prelude).text()

    expect(markup).toContain('Lenken er ugyldig, utløpt eller allerede brukt.')
    expect(markup).toContain(`<a href="${careerLinks.companyForgotPassword()}">Glemt passord?</a>`)
    expect(markup).not.toContain('administrator')
})
