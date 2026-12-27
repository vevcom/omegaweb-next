import { appHref } from '@/lib/sites/href'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

// The bar is imported after the mocks, since an import at the top is run before them.
let mockPathname = '/'
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => children,
}))
const loading = import('@/components/NavBar/SubPageNavBar/SubPageNavBar')

test.each([
    ['vever', '/users/vever'],
    ['bjørnås', '/users/bj%C3%B8rn%C3%A5s'],
    ['a%20b', '/users/a%2520b'],
])('the profile of %s is marked as the open page on its own address alone', async (username, address) => {
    const { SubPageNavBarItem } = await loading
    const itemAt = (pathname: string) => {
        mockPathname = pathname
        return renderToStaticMarkup(<SubPageNavBarItem href={appHref(`/users/${username}`)}>Profil</SubPageNavBarItem>)
    }

    expect(itemAt(address)).not.toBe(itemAt(`${address}/groups`))
})

test.each([
    '/committees/pr%C3%B8vkom',
    '/committees/pr%c3%b8vkom',
    '/committees/prøvkom',
])('a committee whose links are made from the address is marked as the open page on %s alone', async address => {
    const { SubPageNavBarItem } = await loading
    const itemAt = (pathname: string) => {
        mockPathname = pathname
        return renderToStaticMarkup(
            <SubPageNavBarItem href={appHref('/committees/pr%C3%B8vkom')}>Forside</SubPageNavBarItem>
        )
    }

    expect(itemAt(address)).not.toBe(itemAt(`${address}/admin`))
})
