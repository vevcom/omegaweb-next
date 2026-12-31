import { requestPath } from './requestHeaders'
import { testDomainConfig } from 'tests/testDomains'
import { Session } from '@/auth/session/Session'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { routes } from '@/lib/routes/routes'
import { segments } from '@/lib/routes/segments'
import { dynamicPage, page } from '@/lib/routes/page'
import { DomainContext } from '@/lib/sites/context'
import { DomainConfig } from '@/lib/sites/domainConfig'
import { ServiceError, Smorekopp } from '@/services/error'
import { beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AnySession } from '@/auth/session/Session'
import type { ServedOn } from '@/lib/sites/context'
import type { UserFiltered } from '@/services/users/types'
import type { ReactNode } from 'react'

// What a page and a layout do, in the order they do it. They are imported after the mocks.
const mockSteps: string[] = []
let mockSession: AnySession = Session.empty()
jest.mock('../../src/auth/session/RenderCacheServerSession', () => ({
    RenderCacheServerSession: {
        fromNextAuth: () => {
            mockSteps.push('session')
            return Promise.resolve(mockSession)
        },
    },
}))
jest.mock('../../src/app/domainContextOfRequest', () => ({
    ...jest.requireActual<object>('../../src/app/domainContextOfRequest'),
    redirectToServingDomain: (servedOn?: ServedOn) => {
        mockSteps.push(`domain ${servedOn ?? 'of the site'}`)
        return Promise.resolve()
    },
}))
jest.mock('../../src/contexts/PageTitleSetter', () => ({
    __esModule: true,
    default: ({ title }: { title: string }) => <title>{title}</title>,
}))
jest.mock('../../src/app/sharingMetadata', () => ({ metadataOfPage: (metadata: object) => metadata }))
const loading = import('@/app/ServerPage')

const { things } = routes({ site: 'OMEGAWEB', mount: '' }, {
    things: page('things', { one: dynamicPage('[id]', segments.id, {}, { query: { search: QueryParams.search } }) }),
})
const user: UserFiltered = {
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
    acceptedTerms: new Date(0),
    allergies: null,
    studentCard: null,
    imageConsent: false,
    createdAt: new Date(0),
    updatedAt: new Date(0),
}
const registered = Session.fromJsObject({ user, permissions: [], memberships: [] })
const unregistered = Session.fromJsObject({ user: { ...user, acceptedTerms: null }, permissions: [], memberships: [] })
const backHere = `callbackUrl=${encodeURIComponent(requestPath)}`

beforeEach(() => {
    DomainContext.configure(testDomainConfig)
    mockSteps.length = 0
    mockSession = registered
})

describe('the steps of a page', () => {
    test('are its domain, the session, the operation, the title and what is shown', async () => {
        expect(await pageOf({ id: '7' })).toEqual({ shown: '<title>Tingen</title><p>7</p>' })
        expect(mockSteps).toEqual(['domain of the site', 'session', 'operation', 'metadata', 'render'])
    })

    test('take the domain it says it is served on', async () => {
        await pageOf({ id: '7' }, { servedOn: 'auth-domain' })
        expect(mockSteps[0]).toBe('domain auth-domain')
    })

    test('stop before the operation at an address its route does not read, also for one who is not registered', async () => {
        expect(await pageOf({ id: 'syv' })).toEqual({ left: expect.stringContaining('404') })
        expect(mockSteps).toEqual(['domain of the site', 'session'])

        mockSession = unregistered
        expect(await pageOf({ id: 'syv' })).toEqual({ left: expect.stringContaining('/register') })
    })
})

describe('the steps of a layout', () => {
    test('are the session, the operation and what is shown, on whatever domain it is', async () => {
        expect(await layoutOf({ id: '7' })).toEqual({ shown: '<p>7</p>children' })
        expect(mockSteps).toEqual(['session', 'operation', 'render'])
    })

    test('stop before the operation at an address its route does not read', async () => {
        expect(await layoutOf({ id: 'syv' })).toEqual({ left: expect.stringContaining('404') })
        expect(mockSteps).toEqual(['session'])
    })
})

describe.each([
    ['a page', pageOf],
    ['the metadata of a page', metadataOf],
    ['a layout', layoutOf],
])('%s', (_, answerFor) => {
    test('sends one who has not accepted the terms to register, and back here, before it loads anything', async () => {
        mockSession = unregistered

        const { left } = await answerFor({ id: '7' })
        expect(left).toMatch(/^NEXT_REDIRECT;/)
        expect(left).toContain(`/register?${backHere}`)
        expect(mockSteps).not.toContain('operation')
    })

    test('sends them to register on the domain set apart to sign users in, where there is one', async () => {
        mockSession = unregistered
        DomainContext.configure(DomainConfig.parse({
            'omega.ntnu.no': { site: 'OMEGAWEB', main: true },
            'login.omega.ntnu.no': { auth: true },
        }))

        const { left } = await answerFor({ id: '7' })
        expect(left).toContain('https://login.omega.ntnu.no/register?')
    })

    test('lets them in where it says so, and a visitor, who has no terms to accept', async () => {
        mockSession = unregistered
        expect(await answerFor({ id: '7' }, { allowUnregistered: true })).not.toHaveProperty('left')

        mockSession = Session.empty()
        expect(await answerFor({ id: '7' })).not.toHaveProperty('left')
    })

    test('is not found, or sends to the login and back here, where the operation says so', async () => {
        expect(await answerFor({ id: '7' }, { fails: new ServiceError('NOT FOUND', 'Finnes ikke') }))
            .toEqual({ left: expect.stringContaining('404') })

        const { left } = await answerFor({ id: '7' }, { fails: new Smorekopp('UNAUTHENTICATED') })
        expect(left).toMatch(/^NEXT_REDIRECT;/)
        expect(left).toContain(`/api/sso/start?${backHere}`)
    })

    test('throws a bug on', async () => {
        const bug = new TypeError('undefined is not a function')
        await expect(answerFor({ id: '7' }, { fails: bug })).rejects.toBe(bug)
    })
})

test('every other service error is shown in place of the page and the layout, and makes the title', async () => {
    const refused = () => ({ fails: new Smorekopp('UNAUTHORIZED', 'Bare for styret') })

    expect((await pageOf({ id: '7' }, refused())).shown).toContain('Bare for styret')
    const { shown } = await layoutOf({ id: '7' }, refused())
    expect(shown).toContain('Bare for styret')
    expect(shown).not.toContain('children')
    expect(await metadataOf({ id: '7' }, refused())).toEqual({ shown: JSON.stringify({ title: 'Feil' }) })
})

type Says = { allowUnregistered?: boolean, servedOn?: ServedOn, fails?: Error }
type Answer = { shown?: string, left?: string }

async function pageOf(params: { id: string }, says: Says = {}): Promise<Answer> {
    const shown = (await thingPage(says)).page({ params: Promise.resolve(params), searchParams: Promise.resolve({}) })
    return answerOf(async () => renderToStaticMarkup(await shown))
}

async function metadataOf(params: { id: string }, says: Says = {}): Promise<Answer> {
    const metadata = (await thingPage(says))
        .generateMetadata({ params: Promise.resolve(params), searchParams: Promise.resolve({}) })
    return answerOf(async () => JSON.stringify(await metadata))
}

async function layoutOf(params: { id: string }, { allowUnregistered, fails }: Says = {}): Promise<Answer> {
    const { serverLayout } = await loading
    const layout = serverLayout({
        route: things.one,
        allowUnregistered,
        operation: ({ params: { id } }) => loaded(id, fails),
        render: ({ data, children }) => shownOf(data, children),
    })
    const shown = layout({ params: Promise.resolve(params), children: 'children' })
    return answerOf(async () => renderToStaticMarkup(await shown))
}

async function thingPage({ fails, ...says }: Says) {
    const { serverPage } = await loading
    return serverPage({
        ...says,
        route: things.one,
        operation: ({ params: { id } }) => loaded(id, fails),
        metadata: () => {
            mockSteps.push('metadata')
            return { title: 'Tingen' }
        },
        render: ({ data }) => shownOf(data),
    })
}

function loaded(id: number, fails?: Error) {
    mockSteps.push('operation')
    if (fails) throw fails
    return id
}

function shownOf(id: number, children?: ReactNode) {
    mockSteps.push('render')
    return <><p>{id}</p>{children}</>
}

/** What is shown, or the digest by which Next is told to leave the page. What Next does not know is thrown on. */
async function answerOf(show: () => Promise<string>): Promise<Answer> {
    try {
        return { shown: await show() }
    } catch (error) {
        if (error instanceof Error && 'digest' in error) return { left: String(error.digest) }
        throw error
    }
}
