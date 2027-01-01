import { createTestUser } from 'tests/users'
import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { prisma } from '@/prisma-pn-client-instance'
import { userPrivateSelection } from '@/services/users/constants'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type { AnySession } from '@/auth/session/Session'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent, ReactElement } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []
const mockRequest: { session: AnySession } = { session: Session.empty() }

// The browser decides the authorizer for a visitor, which the authorizers here let in, and the server runs each act for the
// user the request is of, so the guard keeps the acts apart by that user. What renders a form is imported after the mocks,
// since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockRequest.session) },
}))
// A render on the server runs no effect and keeps no element, so each form's store is taken as it is made, and
// each <form>'s props as it is rendered, for the test to do what a field and a press of the button would.
jest.mock('../../../src/app/_components/Form/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/formStore')
    return {
        ...actual,
        createFormStore: (...args: Parameters<typeof actual.createFormStore>) => {
            const store = actual.createFormStore(...args)
            mockStores.push(store)
            return store
        },
    }
})
jest.mock('react/jsx-runtime', () => {
    const actual = jest.requireActual<typeof JsxRuntime>('react/jsx-runtime')
    return {
        ...actual,
        jsx: (...args: Parameters<typeof actual.jsx>) => actual.jsx(...mockTakingForms(args)),
        jsxs: (...args: Parameters<typeof actual.jsxs>) => actual.jsxs(...mockTakingForms(args)),
    }
})
jest.mock('react/jsx-dev-runtime', () => {
    const actual = jest.requireActual<typeof JsxDevRuntime>('react/jsx-dev-runtime')
    return { ...actual, jsxDEV: (...args: Parameters<typeof actual.jsxDEV>) => actual.jsxDEV(...mockTakingForms(args)) }
})
const loading = Promise.all([import('./retryKeyFixtures'), import('@/components/Form/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
    const { id } = await createTestUser('retrykeys')
    const user = await prisma.user.findUniqueOrThrow({ where: { id }, select: userPrivateSelection })
    mockRequest.session = Session.fromJsObject({ user, permissions: [], memberships: [] })
})

beforeEach(() => {
    mockStores.length = 0
    mockForms.length = 0
    fixtures.server.acts.length = 0
})

afterEach(() => {
    jest.restoreAllMocks()
})

describe('a form of an operation guarded against retries', () => {
    test('sends the same key again after an answer lost on its way back, and the act is done once', async () => {
        const sent = answersLost(fixtures.capabilities.create, [1])
        const store = mounted(<Form.Form submitter={fixtures.CreateSubmitter} />, { name: 'Kari' })

        await pressed()
        expect(store.generalErrors()).toEqual([{ message: 'En ukjent feil har oppstått' }])
        await pressed()

        expect(store.submitState()).toBe('succeeded')
        expect(keysOf(sent)).toHaveLength(2)
        expect(new Set(keysOf(sent)).size).toBe(1)
        expect(fixtures.server.acts).toEqual(['Kari'])
    })

    test('makes a new key for other values, which are a new act', async () => {
        const sent = answersLost(fixtures.capabilities.create, [1])
        const store = mounted(<Form.Form submitter={fixtures.CreateSubmitter} />, { name: 'Kari' })

        await pressed()
        store.setValue('name', 'Ola')
        await pressed()

        expect(new Set(keysOf(sent)).size).toBe(2)
        expect(fixtures.server.acts).toEqual(['Kari', 'Ola'])
    })

    test('makes a new key after a success, so the very same values are a new act', async () => {
        const sent = answersLost(fixtures.capabilities.create, [])
        mounted(<Form.Form submitter={fixtures.CreateSubmitter} />, { name: 'Kari' })

        await pressed()
        await new Promise(resolve => setTimeout(resolve, SUCCESS_FEEDBACK_TIME + 100))
        await pressed()

        expect(new Set(keysOf(sent)).size).toBe(2)
        expect(fixtures.server.acts).toEqual(['Kari', 'Kari'])
    }, 10_000)

    test('sends a part lost on its way back again under its own key, and every part is an act of its own', async () => {
        const sent = answersLost(fixtures.capabilities.upload, [2])
        const store = mounted(<Form.Form submitter={fixtures.UploadSubmitter} />, {
            names: ['a', 'b', 'a', 'b', 'e'],
            credit: 'Foto',
        })

        await pressed()
        expect(store.value('names')).toEqual(['a', 'b', 'e'])
        await pressed()

        const keys = keysOf(sent)
        expect(keys).toHaveLength(4)
        expect(keys[2]).toBe(keys[1])
        expect(new Set(keys).size).toBe(3)
        expect(fixtures.server.acts).toEqual(['a b', 'a b', 'e'])
    })
})

describe('a part of files whose answer was lost', () => {
    test('is sent again as it was, under its key, also when more files were added to the list since', async () => {
        const sent = answersLost(fixtures.capabilities.uploadFiles, [1])
        const [first, second, added] = ['a', 'b', 'c'].map(name => new File([name], `${name}.png`))
        const store = mounted(<Form.Form submitter={fixtures.UploadFilesSubmitter} />, { files: [first] })

        await pressed()
        expect(store.value('files')).toEqual([first])
        store.setValue('files', [first, second, added])
        await pressed()

        const keys = keysOf(sent)
        expect(keys).toHaveLength(3)
        expect(keys[1]).toBe(keys[0])
        expect(keys[2]).not.toBe(keys[0])
        expect(store.submitState()).toBe('succeeded')
        expect(fixtures.server.acts).toEqual(['a.png', 'b.png c.png'])
    })

    test('is not sent as it was when a file of it is taken out', async () => {
        const sent = answersLost(fixtures.capabilities.uploadFiles, [1])
        const [first, second] = ['a', 'b'].map(name => new File([name], `${name}.png`))
        const store = mounted(<Form.Form submitter={fixtures.UploadFilesSubmitter} />, { files: [first, second] })

        await pressed()
        store.setValue('files', [second])
        await pressed()

        expect(new Set(keysOf(sent)).size).toBe(2)
        expect(fixtures.server.acts).toEqual(['a.png b.png', 'b.png'])
    })
})

describe('what is not guarded', () => {
    test('a form of an unguarded operation calls its action with its data alone', async () => {
        const sent = answersLost(fixtures.capabilities.plain, [])
        mounted(<Form.Form submitter={fixtures.PlainSubmitter} />, { name: 'Kari' })

        await pressed()

        expect(sent).toEqual([[{ data: { name: 'Kari' } }]])
    })
})

/**
 * Records what the capability's action is sent, and loses the answer of the calls of the given numbers, counted from
 * the first, on its way back, after the server has done what it was sent.
 */
function answersLost<Args extends unknown[], Answer>(
    capability: { action: (...args: Args) => Promise<Answer> },
    lost: number[],
) {
    const sent: Args[] = []
    const action = capability.action
    jest.spyOn(capability, 'action').mockImplementation(async (...args) => {
        sent.push(args)
        const answer = await action(...args)
        if (lost.includes(sent.length)) throw new Error('Failed to fetch')
        return answer
    })
    return sent
}

function keysOf(sent: unknown[][]) {
    return sent.map(([data]) => (typeof data === 'object' && data !== null && 'retryKey' in data ? data.retryKey : null))
}

function mounted(form: ReactElement, values: Record<string, unknown>) {
    renderToStaticMarkup(form)
    const [store] = mockStores
    for (const [name, value] of Object.entries(values)) {
        store.mount(name, typeof value === 'string' ? '' : [])
        store.setValue(name, value)
    }
    return store
}

function pressed() {
    return mockForms[0].onSubmit({ preventDefault: () => undefined })
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}
