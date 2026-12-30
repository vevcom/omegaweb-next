import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { DomainContext } from '@/lib/sites/context'
import { faMoneyBill, faUser } from '@fortawesome/free-solid-svg-icons'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'

// The panes are imported after the mocks, since an import at the top is run before them.
let mockPathname = '/'
jest.mock('next/navigation', () => ({
    ...jest.requireActual<object>('next/navigation'),
    usePathname: () => mockPathname,
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('localhost', mockPathname),
}))
const loading = import('@/components/MenuPanes/MenuPanes')

const user = userRoutes.user({ username: 'ola' })
const groups = [
    { links: [{ key: 'profile', name: 'Profil', href: user.href, icon: faUser }] },
    { links: [{ key: 'account', name: 'Konto', href: user.account.href, icon: faMoneyBill }] },
]

test.each([
    { address: '/users/ola', marked: ['/users/ola'] },
    { address: '/users/ola/account', marked: ['/users/ola/account'] },
    { address: '/users/ola/account/transactions', marked: ['/users/ola/account'] },
    { address: '/users/ola/menu', marked: [] },
])('the menu marks $marked as the page one is on at $address', async ({ address, marked }) => {
    const { default: MenuPanes } = await loading
    mockPathname = address
    const html = renderToStaticMarkup(
        <MenuPanes groups={groups} root={user.menu.href}>Siden</MenuPanes>
    )

    const current = (html.match(/<a [^>]*>/g) ?? []).filter(link => link.includes('aria-current="page"'))
    expect(current.map(link => /href="([^"]*)"/.exec(link)?.[1])).toEqual(marked)
})
