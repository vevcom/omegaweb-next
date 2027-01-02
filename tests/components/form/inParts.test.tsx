import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { createFormStore } from '@/components/Form/formStore'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import { createActionError } from '@/services/actionError'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import { z } from 'zod'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore, FormValues, PartsSent } from '@/components/Form/formStore'
import type { ActionReturn } from '@/services/actionTypes'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []
const mockRouter = { refresh: jest.fn(), push: jest.fn() }
// The request of this call, counted from the first, is cut off on its way, as by the network.
const mockNetwork: { requests: number, cutOff?: number } = { requests: 0 }

// The session, the router and the page the browser is on are read from providers a page has, so a form here is
// given them by mocks, and its action is called with the session of a visitor, which is read before the operation
// runs and so is where a request is cut off. What renders a form is imported after them, since an import at the top
// is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/bilder' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: {
        fromNextAuth: () => {
            mockNetwork.requests += 1
            if (mockNetwork.requests === mockNetwork.cutOff) return Promise.reject(new Error('Failed to fetch'))
            return Promise.resolve(mockSignedOut.session)
        },
    },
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
const loading = Promise.all([
    import('./inPartsFixtures'),
    import('@/components/Form/sending'),
    import('@/components/Form/Form'),
    import('@/components/Form/steps'),
])
let fixtures: Awaited<typeof loading>[0]
let sending: Awaited<typeof loading>[1]
let Form: Awaited<typeof loading>[2]['Form']
let saveThroughSteps: Awaited<typeof loading>[3]['saveThroughSteps']

beforeAll(async () => {
    const [loadedFixtures, loadedSending, loadedForm, loadedSteps] = await loading
    fixtures = loadedFixtures
    sending = loadedSending
    Form = loadedForm.Form
    saveThroughSteps = loadedSteps.saveThroughSteps
})

const schema = z.object({
    files: z.array(z.string()).min(1, 'Velg minst én').max(2, 'Høyst to av gangen'),
    credit: z.string(),
})

const inParts = { name: 'files', partsOf: (list: unknown[]) => fixtures.pairs(list) }

describe('a list sent in parts', () => {
    test('is sent one call for each part, in order, each with the other values, and succeeds after the last', async () => {
        const store = storeHolding(['a', 'b', 'c', 'd', 'e'])
        const shown: PartsSent[] = []
        store.subscribeToForm(() => {
            const sent = store.partsSent()
            if (sent) shown.push(sent)
        })
        const sent: FormValues[] = []
        const after = jest.fn((result: number, values: FormValues) => {
            expect(values.files).toEqual(['a', 'b', 'c', 'd', 'e'])
            expect(sent).toHaveLength(3)
        })

        const saved = await save(store, values => {
            sent.push(values)
            return answered(sent.length)
        }, after)

        expect(sent).toEqual([
            { files: ['a', 'b'], credit: 'Foto' },
            { files: ['c', 'd'], credit: 'Foto' },
            { files: ['e'], credit: 'Foto' },
        ])
        expect(shown).toEqual([{ sent: 0, of: 3 }, { sent: 1, of: 3 }, { sent: 2, of: 3 }])
        expect(after.mock.calls.map(([result]) => result)).toEqual([3])
        expect(saved?.result).toBe(3)
        expect(store.value('files')).toEqual([])
        expect(store.unsaved()).toBe(false)
        expect(store.submitState()).toBe('succeeded')
        expect(store.partsSent()).toBeUndefined()
    })

    test('stops at a refused part and keeps what was not saved, which is all a retry sends', async () => {
        const store = storeHolding(['a', 'b', 'c', 'd', 'e'])
        const sent: unknown[] = []
        const refusingC = (values: FormValues) => {
            sent.push(values.files)
            return Array.isArray(values.files) && values.files[0] === 'c'
                ? Promise.resolve(createActionError('BAD DATA', [{ path: ['files', 0], message: 'Ikke et bilde' }]))
                : answered(0)
        }
        const after = jest.fn(() => undefined)
        const afterRefused = jest.fn(() => undefined)

        expect(await save(store, refusingC, after, afterRefused)).toBeUndefined()
        expect(sent).toEqual([['a', 'b'], ['c', 'd']])
        expect(after).not.toHaveBeenCalled()
        expect(afterRefused).toHaveBeenCalledTimes(1)
        expect(store.value('files')).toEqual(['c', 'd', 'e'])
        expect(store.errors('files').map(issue => issue.message)).toEqual(['Ikke et bilde'])
        expect(store.unsaved()).toBe(true)
        expect(store.submitState()).toBe('idle')
        expect(store.partsSent()).toBeUndefined()

        expect(await save(store, refusingC, after, afterRefused)).toBeUndefined()
        expect(afterRefused).toHaveBeenCalledTimes(2)

        sent.length = 0
        await save(store, values => {
            sent.push(values.files)
            return answered(0)
        }, after, afterRefused)
        expect(sent).toEqual([['c', 'd'], ['e']])
        expect(after).toHaveBeenCalledTimes(1)
        expect(afterRefused).toHaveBeenCalledTimes(2)
        expect(store.value('files')).toEqual([])
    })

    test('refused by the server runs each step for that, also after one that throws', async () => {
        const store = storeHolding(['a'])
        const next = jest.fn(() => undefined)
        const throwing = () => {
            throw new Error('Thrown by the test.')
        }
        const refusing = () => Promise.resolve(createActionError('BAD DATA', 'Nei'))
        const submitted = store.startSubmit()
        await (submitted && saveThroughSteps<FormValues, number>(
            store,
            submitted,
            new Set([{ current: { afterPartRefused: throwing } }, { current: { afterPartRefused: next } }]),
            values => sending.sendInParts(store, inParts, values, refusing),
        ))
        expect(next).toHaveBeenCalledTimes(1)
        expect(store.generalErrors()).toEqual([{ message: 'Nei' }])
    })

    test('is checked part by part before any is sent, and an empty list as one part', async () => {
        const send = jest.fn(() => answered(0))
        expect(await save(storeHolding(['a', 'b', 'c', 'd', 'e']), send)).toBeDefined()
        send.mockClear()

        const empty = storeHolding([])
        expect(await save(empty, send)).toBeUndefined()
        expect(empty.errors('files').map(issue => issue.message)).toEqual(['Velg minst én'])

        const lastRefused = storeHolding(['a', 'b', 'c', 'd', 5])
        const afterRefused = jest.fn(() => undefined)
        expect(await save(lastRefused, send, () => undefined, afterRefused)).toBeUndefined()
        expect(send).not.toHaveBeenCalled()
        expect(afterRefused).not.toHaveBeenCalled()
        expect(lastRefused.errors('files')).toHaveLength(1)
        expect(lastRefused.value('files')).toEqual(['a', 'b', 'c', 'd', 5])
    })

    test('sends nothing on a second submit while its parts are sent', async () => {
        const store = storeHolding(['a', 'b', 'c'])
        let answer: () => void = () => undefined
        const waiting = new Promise<void>(resolve => {
            answer = resolve
        })
        const send = jest.fn(() => waiting.then(() => answered(0)))

        const first = save(store, send)
        expect(await save(store, send)).toBeUndefined()
        expect(send).toHaveBeenCalledTimes(1)
        answer()
        expect(await first).toBeDefined()
        expect(send).toHaveBeenCalledTimes(2)
    })
})

describe('a form that sends a list in parts', () => {
    beforeEach(() => {
        mockStores.length = 0
        mockForms.length = 0
        mockRouter.refresh.mockClear()
        mockRouter.push.mockClear()
        mockNetwork.requests = 0
        mockNetwork.cutOff = undefined
        fixtures.server.calls.length = 0
        fixtures.server.refuses = []
        jest.useFakeTimers()
    })

    afterEach(() => {
        jest.useRealTimers()
    })

    test('refreshes, closes its pop-up and navigates once, after the last part, with what the last call gave', async () => {
        const remove = jest.fn()
        const store = await uploaded(remove, ['a', 'b', 'c', 'd', 'e'])

        expect(fixtures.server.calls).toEqual([
            { names: ['a', 'b'], credit: 'Foto' },
            { names: ['c', 'd'], credit: 'Foto' },
            { names: ['e'], credit: 'Foto' },
        ])
        expect(store.submitState()).toBe('succeeded')
        expect(store.value('names')).toEqual([])
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(remove).toHaveBeenCalledTimes(1)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(mockRouter.push).toHaveBeenCalledTimes(1)
        expect(mockRouter.push).toHaveBeenCalledWith('/bilder/3')
    })

    test('does nothing after a part the server refuses, and a press again sends only what was not saved', async () => {
        const remove = jest.fn()
        fixtures.server.refuses = ['c']
        const store = await uploaded(remove, ['a', 'b', 'c', 'd', 'e'])

        expect(fixtures.server.calls.map(call => call.names)).toEqual([['a', 'b'], ['c', 'd']])
        expect(store.value('names')).toEqual(['c', 'd', 'e'])
        expect(store.errors('names').map(issue => issue.message)).toEqual(['Ikke et bilde'])
        expect(store.submitState()).toBe('idle')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(remove).not.toHaveBeenCalled()
        expect(mockRouter.refresh).not.toHaveBeenCalled()
        expect(mockRouter.push).not.toHaveBeenCalled()

        fixtures.server.refuses = []
        await mockForms[0].onSubmit({ preventDefault: () => undefined })
        expect(fixtures.server.calls.map(call => call.names)).toEqual([['a', 'b'], ['c', 'd'], ['c', 'd'], ['e']])
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(remove).toHaveBeenCalledTimes(1)
        expect(mockRouter.push).toHaveBeenCalledWith('/bilder/4')
    })

    test('says something went wrong when a request is cut off, and keeps the part cut off and those after', async () => {
        const remove = jest.fn()
        mockNetwork.cutOff = 2
        const store = await uploaded(remove, ['a', 'b', 'c', 'd', 'e'])

        expect(fixtures.server.calls.map(call => call.names)).toEqual([['a', 'b']])
        expect(store.generalErrors()).toEqual([{ message: 'En ukjent feil har oppstått' }])
        expect(store.value('names')).toEqual(['c', 'd', 'e'])
        expect(store.submitState()).toBe('idle')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(remove).not.toHaveBeenCalled()
        expect(mockRouter.push).not.toHaveBeenCalled()
    })
})

function storeHolding(files: unknown[]) {
    const store = createFormStore(values => sending.checkSent(schema, inParts, values))
    store.mount('files', [])
    store.mount('credit', '')
    store.setValue('files', files)
    store.setValue('credit', 'Foto')
    return store
}

async function save(
    store: FormStore,
    sendPart: (values: FormValues) => Promise<ActionReturn<number>>,
    afterSave?: (result: number, values: FormValues) => void,
    afterPartRefused?: () => void,
) {
    const steps = new Set(afterSave ? [{ current: { afterSave, afterPartRefused } }] : [])
    const submitted = store.startSubmit()
    return submitted && saveThroughSteps<FormValues, number>(
        store,
        submitted,
        steps,
        values => sending.sendInParts(store, inParts, values, sendPart),
    )
}

/** Renders the upload in a pop-up, picks the names, writes the credit and presses its button. */
async function uploaded(remove: (key: string | number) => void, names: string[]) {
    renderToStaticMarkup(<PopUpContext.Provider value={{
        show: () => undefined,
        remove,
        keyOfCurrentNode: undefined,
        container: null,
    }}>
        <InsidePopUpContext.Provider value="upload">
            <Form.Form
                submitter={fixtures.UploadSubmitter}
                navigateWith="/bilder"
                refreshOnSuccess
                closePopUpOnSuccess
            />
        </InsidePopUpContext.Provider>
    </PopUpContext.Provider>)
    const [store] = mockStores
    store.mount('names', [])
    store.mount('credit', '')
    store.setValue('names', names)
    store.setValue('credit', 'Foto')
    await mockForms[0].onSubmit({ preventDefault: () => undefined })
    return store
}

function answered(result: number): Promise<ActionReturn<number>> {
    return Promise.resolve({ success: true, data: result })
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}
