import './siteRouter'
import './requestHeaders'
import { PageTitleProvider } from '@/contexts/PageTitle'
import { DomainContext } from '@/lib/sites/context'
import { Session } from '@/auth/session/Session'
import { revueMainLink } from '@/app/(revue)/_lib/revueMainLink'
import { revueTheme, revueThemeOf, shownRevueThemeOf } from '@/app/(revue)/_lib/revueTheme'
import { revueOperations } from '@/services/revue/operations'
import { afterAll, beforeAll, expect, jest, test } from '@jest/globals'
import { prerender } from 'react-dom/static'
import type { AnySession } from '@/auth/session/Session'

const year = 2026
const palette = {
    themeBackground: '#123456',
    themePrimary: '#abcdef',
    themeSecondary: '#fedcba',
    themeAccent: '#654321',
}
const visitor = Session.empty()
const revueAdmin = Session.fromJsObject({ user: null, permissions: ['REVUE_ADMIN'], memberships: [] })
const released = new Date('2020-01-01')
const unreleased = new Date('2100-01-01')

let mockSession: AnySession = visitor

// The session and the domain are the test's. The page is imported after the mocks.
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
const loading = import('@/app/(revue)/revue/[year]/teaser/page')

let revueId: number

beforeAll(async () => {
    revueId = (await revueOperations.create.internalCall({ data: { year, name: 'Navnet', ...palette } })).id
})

afterAll(async () => {
    await revueOperations.destroy.internalCall({ params: { revueId } })
})

test.each([
    ['not to a visitor before the release', visitor, unreleased, false],
    ['to a revue admin before the release', revueAdmin, unreleased, true],
    ['to a visitor after the release', visitor, released, true],
])('the teaser links to the article %s', async (_when, session, releaseTime, isLinked) => {
    await revueOperations.update.internalCall({ params: { revueId }, data: { releaseTime } })
    mockSession = session

    const { default: page } = await loading
    const rendered = await page({ params: Promise.resolve({ year: `${year}` }), searchParams: Promise.resolve({}) })
    const { prelude } = await prerender(<PageTitleProvider>{rendered}</PageTitleProvider>)
    const shown = await new Response(prelude).text()

    expect(shown).toContain('Teaser')
    expect(/href="[^"]*\/2026"/.test(shown)).toBe(isLinked)
})

test('a link to a revue goes to its teaser until the release', () => {
    expect(revueMainLink({ year, released: false }).href).toMatch(/\/2026\/teaser$/)
    expect(revueMainLink({ year, released: true }).href).toMatch(/\/2026$/)
})

test('a revue whose palette is secret is painted with the static theme', () => {
    expect(shownRevueThemeOf({ palette: null })).toEqual(revueTheme)
    expect(shownRevueThemeOf({ palette })).toEqual(revueThemeOf(palette))
})
