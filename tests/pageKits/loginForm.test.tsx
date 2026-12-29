import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { appHref } from '@/lib/sites/href'
import { afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'

let mockUser: { username: string } | null = null
const mockLinks: { children: ReactNode, onClick?: () => void }[] = []

// The form is imported after the mocks, since an import at the top is run before them.
jest.mock('next-auth/react', () => ({ signIn: () => Promise.resolve() }))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: { user: mockUser, companyUser: null } }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ resolveHref: (path: string) => path }),
}))
jest.mock('../../src/app/_components/SiteLink/SiteLink', () => ({
    __esModule: true,
    default: (link: typeof mockLinks[number]) => {
        mockLinks.push(link)
        return link.children
    },
}))
const loading = import('@/pageKits/auth/components/LoginForm')
let LoginForm: Awaited<typeof loading>['default']

beforeAll(async () => {
    LoginForm = (await loading).default
})

afterEach(() => {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'document')
})

describe('the login form', () => {
    const notice = 'Appen Sct. Omega på denne telefonen ber om å bli logget inn.'

    test.each([
        ['the password and Feide', null, 'Logg inn med Feide'],
        ['going on as who is signed in', { username: 'kari' }, 'Du er allerede logget inn som kari.'],
    ])('says that an app asks, above %s, and nothing of it in a browser', (_, user, choice) => {
        mockUser = user
        const inApp = formFor({ appName: 'Sct. Omega', consent: 'omega.ntnu.no challenge' })
        expect(inApp).toContain(notice)
        expect(inApp.indexOf(notice)).toBeLessThan(inApp.indexOf(choice))

        const inBrowser = formFor(null)
        expect(inBrowser).toContain(choice)
        expect(inBrowser).not.toContain('Appen')
    })

    test('keeps the consent to that app for the authorize endpoint when the visitor goes on, and not before', () => {
        const document = { cookie: '' }
        Object.assign(globalThis, { document, window: { location: { protocol: 'https:' } } })
        mockUser = { username: 'kari' }
        mockLinks.length = 0
        formFor({ appName: 'Sct. Omega', consent: 'omega.ntnu.no challenge' })
        expect(document.cookie).toBe('')

        mockLinks.find(link => link.children === 'Fortsett')?.onClick?.()
        expect(document.cookie).toMatch(/^__Host-omega-app-consent=omega\.ntnu\.no%20challenge; path=\/; .*; secure$/)
    })
})

function formFor(appSignIn: { appName: string, consent: string } | null) {
    return renderToStaticMarkup(<LoginForm
        config={omegaAuthPages}
        callbackUrl={appHref('/users/me')}
        destination={null}
        appSignIn={appSignIn}
        logout={appHref('/logout')}
        initialError={null}
    />)
}
