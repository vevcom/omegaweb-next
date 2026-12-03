import { Session } from '@/auth/session/Session'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/Declared/formStore'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []

// The session and the router are read from providers a page has, so a form here is given them by mocks, and its
// action is called with the session of a visitor. What renders a form is imported after them, since an import at
// the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
// A render on the server runs no effect and keeps no element, so the form's store is taken as it is made, and the
// <form>'s props as it is rendered, for the test to do what a field and a press of the button would.
jest.mock('../../../src/app/_components/Form/Declared/formStore', () => {
    const actual = jest.requireActual<typeof FormStoreModule>('../../../src/app/_components/Form/Declared/formStore')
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
const loadingFixtures = import('./memberFixtures')
let fixtures: Awaited<typeof loadingFixtures>

beforeAll(async () => {
    fixtures = await loadingFixtures
})

describe('a form of one member of a union', () => {
    test('starts from the discriminator at its value, and sends it with a submit that has no field of it', async () => {
        const { CommitteeSubmitter, received } = fixtures
        renderToStaticMarkup(<CommitteeSubmitter defaultValues={{ committeeId: 3 }} />)
        const [store] = mockStores

        expect(store.value('type')).toBe('COMMITTEE')

        store.mount('committeeId', undefined)
        store.mount('name', '')
        store.setValue('name', 'Band')
        await mockForms[0].onSubmit({ preventDefault: () => undefined })

        expect(store.errors('name')).toEqual([])
        expect(store.generalErrors()).toEqual([])
        expect(received).toEqual([{ type: 'COMMITTEE', name: 'Band', committeeId: 3 }])
    })
})

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}
