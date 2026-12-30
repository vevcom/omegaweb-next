import { mountedInFakeDocument } from 'tests/fakeDocument'
import { appHref } from '@/lib/sites/href'
import { expect, jest, test } from '@jest/globals'
import type { ReactNode } from 'react'

// The address and the router are read from providers a page has. The component is imported after the mocks.
jest.mock('../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({ replace: jest.fn() }) }))
jest.mock('../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/users' }) }))
jest.mock('next/navigation', () => ({ useSearchParams: () => null }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}))
const loading = import('@/components/HeaderItems/HeaderRow')

test('the way back comes first, then something new, the search, the items of the page and the archive', async () => {
    const { default: HeaderRow } = await loading
    const page = await mountedInFakeDocument(<HeaderRow
        archiveHref={appHref('/news/archive')}
        headerItem={<button>Filtre</button>}
        search={{ value: '', label: 'Søk etter navn' }}
        createItem={<button>Ny</button>}
        back={{ href: appHref('/'), label: 'Forsiden' }}
    />)
    expect(page.text()).toBe('ForsidenNySøk etter navnFiltreArkiv')

    await page.render(<HeaderRow
        archiveHref={appHref('/news/archive')}
        headerItem={<button>Filtre</button>}
        createItem={<button>Ny</button>}
    />)
    expect(page.text()).toBe('NyFiltreArkiv')
    await page.unmount()
})
