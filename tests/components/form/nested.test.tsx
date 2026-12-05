import { Session } from '@/auth/session/Session'
import { beforeAll, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/Declared/formStore'
import type { FormStore } from '@/components/Form/Declared/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent, ReactNode } from 'react'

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
// Dragging needs a DOM, and the list is not what is tested here.
jest.mock('../../../src/app/_components/UI/ReorderableList', () => ({ __esModule: true, default: () => null }))
// A render on the server runs no effect and keeps no element, so each form's store is taken as it is made, and
// each <form>'s props as it is rendered, for the test to do what a field and a press of the button would.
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
const loading = Promise.all([import('./nestedFixtures'), import('@/components/Form/Declared/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
})

describe('a submitter inside another', () => {
    test('inside one that saves itself renders, and each saves its own values to its own action', async () => {
        const { OrderSubmitter, NoteSubmitter, received } = fixtures
        mockStores.length = 0
        mockForms.length = 0
        // The check mark of a submit is taken away by a timer, which would outlast the test.
        jest.useFakeTimers()

        const rendered = renderToStaticMarkup(
            <Form.Form
                submitter={OrderSubmitter}
                autosave
                defaultValues={{ ids: [1, 2] }}
                props={{ inside: <Form.Form
                    submitter={NoteSubmitter}
                    defaultValues={{ text: '' }}
                    submitText="Lagre"
                    props={{}}
                /> }}
            />
        )
        expect(rendered.match(/<form/g)).toHaveLength(1)

        const [order, note] = mockStores
        order.mount('ids', [])
        note.mount('text', '')
        order.setValue('ids', [2, 1])
        order.leave('ids')
        note.setValue('text', 'Hei')
        await mockForms[0].onSubmit({ preventDefault: () => undefined })
        await jest.advanceTimersByTimeAsync(0)
        jest.useRealTimers()

        expect(received).toEqual({ order: [{ ids: [2, 1] }], note: [{ text: 'Hei' }] })
    })

    test('inside one with a button throws, also one that saves itself', () => {
        const { OrderSubmitter, NoteSubmitter } = fixtures
        const message = 'A submitter is inside another submitter that has a button'

        const around = (inside: ReactNode) => <Form.Form submitter={NoteSubmitter} props={{ inside }} />

        expect(() => renderToStaticMarkup(around(<Form.Form submitter={NoteSubmitter} props={{}} />))).toThrow(message)
        expect(() => renderToStaticMarkup(around(<Form.Form submitter={OrderSubmitter} autosave props={{}} />)))
            .toThrow(message)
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
