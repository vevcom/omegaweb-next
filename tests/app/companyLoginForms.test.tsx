import LanguageProvider from '@/contexts/Language'
import { Session } from '@/auth/session/Session'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { DomainContext } from '@/lib/sites/context'
import { appHref } from '@/lib/sites/href'
import { testDomainConfig } from 'tests/testDomains'
import { afterAll, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { Language } from '@/lib/languages'
import type { ReactNode } from 'react'

const START_ROUTE = 'https://contactor.no/api/sso/start'

const mockSignIn = jest.fn<(...args: unknown[]) => Promise<unknown>>()
type AccountFlowsConfig = { afterPasswordChosen: { signedIn: () => string } }
const mockImplementAccountFlowComponents = jest.fn((config: AccountFlowsConfig) => ({ config }))
let mockSession: AnySession = Session.empty()

// The forms are imported after the mocks, since an import at the top is run before them.
jest.mock('next-auth/react', () => ({ signIn: (...args: unknown[]) => mockSignIn(...args) }))
jest.mock('../../src/auth/session/useSession', () => ({
    useSession: () => ({ loading: false, session: mockSession }),
}))
jest.mock('../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => DomainContext.fromBrowser('login.omega.ntnu.no', '/career/company-login'),
}))
jest.mock('../../src/app/_components/AccountFlows/AccountFlowComponents', () => ({
    implementAccountFlowComponents: (config: AccountFlowsConfig) => mockImplementAccountFlowComponents(config),
}))
const loading = import('@/app/(careers)/career/(company-auth)/company-login/CompanyLoginForm')

beforeAll(() => DomainContext.configure(DomainConfig.parse({
    'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
    'contactor.no': { site: 'CAREERS', main: true },
    'login.omega.ntnu.no': { auth: true },
})))
afterAll(() => DomainContext.configure(testDomainConfig))
beforeEach(() => {
    mockSession = Session.empty()
})

describe('a company user', () => {
    test('who signs in goes on by the career site\'s start route, to the page they were going to', async () => {
        mockSignIn.mockResolvedValue({ ok: true })
        const { submit } = await loginForm()

        expect(await submit()).toBe(`${START_ROUTE}?callbackUrl=%2Fcareer%2Fjob-ads`)
        expect(mockSignIn).toHaveBeenCalledWith('company-credentials', expect.objectContaining({
            email: 'kari@example.com',
        }))
    })

    test('who has chosen a password goes on by the career site\'s start route, to its frontpage', async () => {
        await import('@/app/(careers)/career/(company-auth)/companyUserAccountFlowComponents')

        expect(mockImplementAccountFlowComponents.mock.calls.map(([config]) => config.afterPasswordChosen.signedIn()))
            .toEqual([`${START_ROUTE}?callbackUrl=%2Fcareer`])
    })

    test('who is signed in is offered to go on or to log out, and is not told to become one', async () => {
        mockSession = Session.fromJsObject({
            ...Session.empty().toJsObject(),
            companyUser: {
                id: 1, email: 'kari@example.com', firstname: 'Kari', lastname: 'Nordmann', admin: false,
                company: { id: 1, name: 'Bedrift' },
            },
        })
        const { html } = await loginForm()

        expect(html).toContain('<p>Du er allerede logget inn som Kari Nordmann.</p>')
        expect(html).toContain(`<a href="${START_ROUTE}?callbackUrl=%2Fcareer%2Fjob-ads">Fortsett</a>`)
        expect(html).toContain('Logg ut</a>')
    })

    test('reads the login in the language they chose, the names of its fields too', async () => {
        const { html } = await loginForm('en')

        expect(html).toContain('<h1>Company login</h1>')
        expect(html).toContain('Password')
        expect(html).not.toMatch(/passord|logg inn|bedrift/i)
    })
})

/** The company login as rendered, and what its form does when it is sent, which gives where the browser is taken. */
async function loginForm(language: Language = 'nb') {
    const { default: CompanyLoginForm } = await loading
    let rendered: ReactNode = null
    function Page() {
        rendered = CompanyLoginForm({ callbackUrl: appHref('/career/job-ads') })
        return rendered
    }
    const html = renderToStaticMarkup(<LanguageProvider language={language}><Page /></LanguageProvider>)
    return {
        html,
        submit: async () => {
            const location = { href: '' }
            Object.assign(globalThis, { window: { location }, FormData: Map })
            await submitHandlerIn(rendered)({ preventDefault: () => undefined, currentTarget: [
                ['email', 'kari@example.com'], ['password', 'et-langt-nok-passord-123'],
            ] })
            return location.href
        },
    }
}

type SubmitHandler = (event: { preventDefault: () => void, currentTarget: [string, string][] }) => Promise<void>

function submitHandlerIn(node: ReactNode): SubmitHandler {
    const props = elementsIn(node).find(hasSubmitHandler)
    if (!props) throw new Error('There is no form to send.')
    return props.onSubmit
}

function elementsIn(node: unknown): object[] {
    if (Array.isArray(node)) return node.flatMap(elementsIn)
    return isValidElement<{ children?: unknown }>(node) ? [node.props, ...elementsIn(node.props.children)] : []
}

function hasSubmitHandler(props: object): props is { onSubmit: SubmitHandler } {
    return 'onSubmit' in props && typeof props.onSubmit === 'function'
}
