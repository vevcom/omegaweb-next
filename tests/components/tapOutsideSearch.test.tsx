import { mountedInFakeDocument } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { expect, jest, test } from '@jest/globals'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// The session, the router and the domain are read from providers a page has. The search is imported after the mocks.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('next/navigation', () => ({ usePathname: () => '/', useSearchParams: () => new URLSearchParams() }))
// It measures what it holds, which has no size here.
jest.mock('../../src/app/_components/ScrollIndicator/ScrollArea', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
const loading = import('@/app/(omegaweb)/GlobalSearch')

test('a tap outside the search closes it and clicks nothing beneath', async () => {
    const { OmegaGlobalSearchProvider, OmegaSearchButton, OmegaGlobalSearch } = await loading
    const page = await mountedInFakeDocument(<OmegaGlobalSearchProvider>
        <OmegaSearchButton />
        <OmegaGlobalSearch navItems={[]} categories={[]} />
    </OmegaGlobalSearchProvider>)
    await page.press('Søk')
    expect(page.all('INPUT')).not.toEqual([])

    expect(await page.tapWhatGoes()).toEqual({ clicks: false })
    expect(page.all('INPUT')).toEqual([])
    await page.unmount()
})
