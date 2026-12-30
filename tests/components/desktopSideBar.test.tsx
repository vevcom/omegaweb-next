import { appHref } from '@/lib/sites/href'
import { DomainContext } from '@/lib/sites/context'
import { faCalendar, faTools } from '@fortawesome/free-solid-svg-icons'
import { expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { NavLink } from '@/lib/navDef/navDef'

// The side bar is imported after the mocks, since an import at the top is run before them.
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('localhost', '/admin'),
}))
jest.mock('next/navigation', () => ({
    ...jest.requireActual<object>('next/navigation'),
    usePathname: () => '/admin',
}))
const loading = import('@/components/NavBar/DesktopSideBar')

const events: NavLink = { key: 'events', name: 'Hvad der hender', href: appHref('/events'), icon: faCalendar }
const admin: NavLink = { key: 'admin', name: 'Administrasjon', href: appHref('/admin'), icon: faTools }

test('the admin entry of the side bar is the last of the list, marked as the page one is on', async () => {
    const { default: DesktopSideBar } = await loading
    const html = renderToStaticMarkup(<DesktopSideBar navItems={[events, admin]} initiallyExpanded />)

    const [list] = /<nav [^>]*aria-label="Hovednavigasjon"[^]*?<\/nav>/.exec(html) ?? ['']

    expect(list.match(/<a [^>]*>/g)).toEqual([
        expect.stringContaining('aria-label="Hvad der hender"'),
        expect.stringMatching(/aria-label="Administrasjon" aria-current="page"/),
    ])
})
