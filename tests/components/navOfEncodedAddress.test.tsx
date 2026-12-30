import { appHref } from '@/lib/sites/href'
import { DomainContext } from '@/lib/sites/context'
import { formatVevenUri } from '@/lib/urlEncoding'
import { expect, jest, test } from '@jest/globals'
import { faBuilding } from '@fortawesome/free-solid-svg-icons'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

// The navs are imported after the mocks, since an import at the top is run before them.
let mockPathname = '/'
jest.mock('next/navigation', () => ({
    ...jest.requireActual<object>('next/navigation'),
    usePathname: () => mockPathname,
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('localhost', mockPathname),
}))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children, 'aria-current': current }: { children: ReactNode, 'aria-current'?: 'page' }) => (
        <a aria-current={current}>{children}</a>
    ),
}))
const loading = Promise.all([
    import('@/app/(careers)/career/companies/[nameAndId]/CompanyTabs'),
    import('@/hooks/useActiveNavHref'),
])

const company = appHref(`/career/companies/${formatVevenUri('Bølgekraft', 5)}`)

test.each([
    '/career/companies/b%c3%b8lgekraft-5',
    '/career/companies/b%C3%B8lgekraft-5',
    '/career/companies/bølgekraft-5',
])('the tabs of a company mark the open one on %s', async address => {
    const [{ default: CompanyTabs }] = await loading
    const markedAt = (pathname: string) => {
        mockPathname = pathname
        const markup = renderToStaticMarkup(<CompanyTabs links={[
            { key: 'overview', name: 'Oversikt', href: company, icon: faBuilding },
            { key: 'users', name: 'Brukere', href: appHref(`${company}/users`), icon: faBuilding },
        ]} />)
        return markup.split('<a').filter(link => link.includes('aria-current="page"'))
            .map(link => /(Oversikt|Brukere)<\/a>/.exec(link)?.[1])
    }

    expect(markedAt(address)).toEqual(['Oversikt'])
    expect(markedAt(`${address}/users`)).toEqual(['Brukere'])
    expect(markedAt(`${address}/users/ola-3`)).toEqual([])
})

test('a nav marks the link to a user whose name needs encoding, on the pages of that user alone', async () => {
    expect(await activeAt('/users/bj%C3%B8rn%C3%A5s')).toBe('/users/bjørnås')
    expect(await activeAt('/users/bj%c3%b8rn%c3%a5s/groups')).toBe('/users/bjørnås')
    expect(await activeAt('/users/bj%C3%B8rn%C3%A5sen')).toBe('/users')
})

async function activeAt(pathname: string) {
    const [, { default: useActiveNavHref }] = await loading
    mockPathname = pathname
    function Active() {
        return useActiveNavHref(['/users', '/users/bjørnås'])
    }
    return renderToStaticMarkup(<Active />)
}
