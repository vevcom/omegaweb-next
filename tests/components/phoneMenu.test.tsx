import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession, SessionUser } from '@/auth/session/Session'

// The menu is imported after the mocks, since an import at the top is run before them.
let mockSession: AnySession
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('localhost', '/'),
}))
jest.mock('../../src/contexts/NavMenu', () => ({
    useNavMenu: () => ({ isOpen: true, setIsOpen: () => undefined }),
}))
jest.mock('../../src/app/(omegaweb)/GlobalSearch', () => ({
    useOmegaGlobalSearch: () => ({ isOpen: false, setIsOpen: () => undefined }),
}))
jest.mock('next/navigation', () => ({
    ...jest.requireActual<object>('next/navigation'),
    usePathname: () => '/',
}))
const loading = import('@/components/NavBar/Menu')

const user: SessionUser['user'] = {
    id: 3,
    username: 'ola',
    firstname: 'Ola',
    lastname: 'Nordmann',
    email: 'ola@omega.ntnu.no',
    flairs: [],
    sex: null,
    relationshipStatus: 'NOT_SPECIFIED',
    relationshipStatusText: '',
    theme: 'LIGHT',
    mobile: null,
    emailVerified: null,
    acceptedTerms: null,
    allergies: null,
    studentCard: null,
    imageConsent: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
}

describe('the link to the page for reporting a concern in the menu of a phone', () => {
    test('is there for one who is signed in, with no permission', async () => {
        const session = Session.fromJsObject({ user, permissions: [], memberships: [] })

        expect(await menuOf(session)).toMatch(/<a [^>]*href="\/report"[^>]*>.*Varsling<\/a>/)
    })

    test('is not there for a visitor, whom the page turns away', async () => {
        expect(await menuOf(Session.empty())).not.toContain('/report')
    })
})

async function menuOf(session: AnySession) {
    mockSession = session
    const { default: Menu } = await loading
    return renderToStaticMarkup(<Menu items={[]} openBtnVariant="mobile" />)
}
