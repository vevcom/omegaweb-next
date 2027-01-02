import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { InsidePopUpContext, PopUpContext } from '@/contexts/PopUp'
import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { renderToStaticMarkup } from 'react-dom/server'
import type * as FormStoreModule from '@/components/Form/formStore'
import type { FormStore } from '@/components/Form/formStore'
import type * as JsxRuntime from 'react/jsx-runtime'
import type * as JsxDevRuntime from 'react/jsx-dev-runtime'
import type { FormEvent, ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockStores: FormStore[] = []
const mockForms: { onSubmit: (event: Pick<FormEvent, 'preventDefault'>) => Promise<void> }[] = []
const mockRouter = { refresh: jest.fn(), push: jest.fn() }
const mockHere = { path: '/committees/a/admin' }

// The session, the router and the page the browser is on are read from providers a page has, so a form here is
// given them by mocks, and its action is called with the session of a visitor. What renders a form is imported
// after them, since an import at the top is run before them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockHere }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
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
const loading = Promise.all([import('./refreshFixtures'), import('@/components/Form/Form')])
let fixtures: Awaited<typeof loading>[0]
let Form: Awaited<typeof loading>[1]['Form']

beforeAll(async () => {
    const [loadedFixtures, loadedForm] = await loading
    fixtures = loadedFixtures
    Form = loadedForm.Form
})

beforeEach(() => {
    mockStores.length = 0
    mockForms.length = 0
    mockRouter.refresh.mockClear()
    mockRouter.push.mockClear()
    jest.useFakeTimers()
})

afterEach(() => {
    jest.useRealTimers()
    mockHere.path = '/committees/a/admin'
    fixtures.server.answer = () => Promise.resolve()
})

describe('a save that refreshes and navigates', () => {
    test('refreshes at once when it only refreshes', async () => {
        const { RenameSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameSubmitter} refreshOnSuccess />, 'b')
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)

        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(mockRouter.push).not.toHaveBeenCalled()
    })

    test('pushes after the check mark and refreshes nothing when it only navigates', async () => {
        const { RenameAndGoSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameAndGoSubmitter} navigateWith="/committees" />, 'b')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME - 1)
        expect(mockRouter.push).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(1)
        expect(mockRouter.push).toHaveBeenCalledWith('/committees/b')
        expect(mockRouter.refresh).not.toHaveBeenCalled()
    })

    test('pushes to an address the declaration says itself, with no navigateWith at the tag', async () => {
        const { RenameAndGoToCommitteeSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameAndGoToCommitteeSubmitter} />, 'b')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push).toHaveBeenCalledWith('/committees/b')
    })

    test('refreshes at once and pushes after the check mark when the push gives the page it is on', async () => {
        const { RenameAndGoSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameAndGoSubmitter} navigateWith="/committees" refreshOnSuccess />, 'a/admin')
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(mockRouter.push).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push).toHaveBeenCalledWith('/committees/a/admin')
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    })

    test('takes an address whose escapes are in the other case as the page it is on', async () => {
        const { RenameAndGoSubmitter } = fixtures
        mockHere.path = '/committees/bl%C3%A5/admin'

        await saved(
            <Form.Form submitter={RenameAndGoSubmitter} navigateWith="/committees" refreshOnSuccess />,
            'bl%c3%a5/admin',
        )
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    })

    test('refreshes with the push, and not before, when the push leaves the page', async () => {
        const { RenameAndGoSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameAndGoSubmitter} navigateWith="/committees" refreshOnSuccess />, 'b')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME - 1)
        expect(mockRouter.refresh).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(1)
        expectRefreshThenPush('/committees/b')
    })

    test('in a pop-up refreshes with the push, and not as the pop-up closes, when the push leaves the page', async () => {
        const { RenameAndGoSubmitter } = fixtures
        const remove = jest.fn()

        await saved(
            <WithPopUp remove={remove}>
                <Form.Form
                    submitter={RenameAndGoSubmitter}
                    navigateWith="/committees"
                    refreshOnSuccess
                    closePopUpOnSuccess
                />
            </WithPopUp>,
            'b',
        )
        await jest.advanceTimersByTimeAsync(2000)
        expect(remove).toHaveBeenCalledWith('rename')
        expect(mockRouter.refresh).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME - 2000)
        expectRefreshThenPush('/committees/b')
    })

    test('in a pop-up refreshes as the pop-up closes, and before it is taken away', async () => {
        const { RenameSubmitter } = fixtures
        const remove = jest.fn()

        await saved(<WithPopUp remove={remove}>
            <Form.Form submitter={RenameSubmitter} closePopUpOnSuccess refreshOnSuccess />
        </WithPopUp>, 'b')
        await jest.advanceTimersByTimeAsync(1999)
        expect(mockRouter.refresh).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(1)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(mockRouter.refresh.mock.invocationCallOrder[0]).toBeLessThan(remove.mock.invocationCallOrder[0])
    })
})

describe('a change saved while the check mark of the save before shows', () => {
    test('has a check mark for its whole time, which the one before does not end', async () => {
        const { RenameSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameSubmitter} />, 'b')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME - 1)
        await savedAgain('c')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME - 1)
        expect(mockStores[0].submitState()).toBe('succeeded')

        await jest.advanceTimersByTimeAsync(1)
        expect(mockStores[0].submitState()).toBe('idle')
    })

    test('goes where it says, and not first to the page the save before stayed on', async () => {
        const { RenameAndGoSubmitter } = fixtures

        await saved(<Form.Form submitter={RenameAndGoSubmitter} navigateWith="/committees" />, 'a/admin')
        await jest.advanceTimersByTimeAsync(1000)
        await savedAgain('c')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/c']])
    })

    test('goes nowhere while it is under way, also when the save before was to go, and then where it says', async () => {
        const answer = await savedAndHeld('c')

        await answer.saves()
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/c']])
    })

    test('goes where it says also when a third save is refused, and not where the first was to go', async () => {
        const answer = await savedAndHeld('c')
        await answer.saves()

        fixtures.server.answer = () => Promise.reject(new Error('Refused by the test.'))
        await savedAgain('d')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/c']])
    })

    test('goes where the save before was to go when it is refused', async () => {
        const answer = await savedAndHeld('c')

        await answer.refuses()
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/a/admin']])
    })

    test('goes once where the save before was to go, also when a third save is refused too', async () => {
        const answer = await savedAndHeld('c')
        await answer.refuses()

        await savedAgain('d')
        await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/a/admin']])
    })

    test('gives a pop-up that has not closed its whole delay again', async () => {
        const { RenameSubmitter } = fixtures
        const remove = jest.fn()

        await saved(<WithPopUp remove={remove}>
            <Form.Form submitter={RenameSubmitter} closePopUpOnSuccess closePopUpDelayMs={2000} />
        </WithPopUp>, 'b')
        await jest.advanceTimersByTimeAsync(1000)
        await savedAgain('c')
        await jest.advanceTimersByTimeAsync(1999)
        expect(remove).not.toHaveBeenCalled()

        await jest.advanceTimersByTimeAsync(1)
        expect(remove).toHaveBeenCalledTimes(1)
    })

    test('keeps a pop-up given a delay of its own open until it has succeeded, and its whole delay after', async () => {
        const { RenameSubmitter } = fixtures
        const remove = jest.fn()

        await saved(<WithPopUp remove={remove}>
            <Form.Form submitter={RenameSubmitter} closePopUpOnSuccess closePopUpDelayMs={2000} />
        </WithPopUp>, 'b')
        await jest.advanceTimersByTimeAsync(1999)
        const saving = savedAgain('c')
        jest.advanceTimersByTime(1)
        expect(mockStores[0].submitState()).toBe('pending')
        expect(remove).not.toHaveBeenCalled()

        await saving
        await jest.advanceTimersByTimeAsync(1999)
        expect(remove).not.toHaveBeenCalled()
        await jest.advanceTimersByTimeAsync(1)
        expect(remove).toHaveBeenCalledTimes(1)
    })
})

describe('a form with a save bar mounted again while a save of it is under way', () => {
    test('waits for that save also when it was pressed twice', async () => {
        const { RenameSubmitter, server } = fixtures
        const answer = held()
        server.answer = () => answer.given
        const form = <Form.Form submitter={RenameSubmitter} saveBar defaultValues={{ name: 'pressed twice' }} />

        const saving = saved(form, 'b')
        await mockForms[0].onSubmit({ preventDefault: () => undefined })
        expect(waits(form)).toBe(true)
        answer.saves()
        await saving
    })

    test('waits for the last save also when an earlier one is refused', async () => {
        const { RenameSubmitter, server } = fixtures
        const answers = { first: held(), second: held() }
        server.answer = name => (name === 'first' ? answers.first : answers.second).given
        const formOf = (name: string) => <Form.Form submitter={RenameSubmitter} saveBar defaultValues={{ name }} />

        const first = saved(formOf('before'), 'first')
        renderToStaticMarkup(formOf('read since'))
        mockStores[1].mount('name', '')
        mockStores[1].setValue('name', 'second')
        const second = mockForms[1].onSubmit({ preventDefault: () => undefined })
        answers.first.refuses()
        await first
        expect(waits(formOf('read since'))).toBe(true)
        answers.second.saves()
        await second
    })

    test('waits for that save also when another form of it has been refused before it was sent', async () => {
        const { RenameSubmitter, server } = fixtures
        const answer = held()
        server.answer = () => answer.given
        const formOf = (name: string) => <Form.Form submitter={RenameSubmitter} saveBar defaultValues={{ name }} />

        const saving = saved(formOf('sent'), 'b')
        renderToStaticMarkup(formOf('not sent'))
        mockStores[1].mount('name', '')
        mockStores[1].setValue('name', undefined)
        await mockForms[1].onSubmit({ preventDefault: () => undefined })
        expect(mockStores[1].submitState()).toBe('idle')
        expect(waits(formOf('sent'))).toBe(true)
        answer.saves()
        await saving
    })
})

function waits(form: ReactNode) {
    return / inert(=|>| )/.test(renderToStaticMarkup(form))
}

/** Renders the form, types the name and presses its button, which saves. */
async function saved(form: ReactNode, name: string) {
    renderToStaticMarkup(form)
    mockStores[0].mount('name', '')
    await savedAgain(name)
}

/** Saves what goes to the page it is on and then `name`, whose answer is held past when the first save goes. */
async function savedAndHeld(name: string) {
    const { RenameAndGoSubmitter, server } = fixtures
    await saved(<Form.Form submitter={RenameAndGoSubmitter} navigateWith="/committees" />, 'a/admin')
    const answer = held()
    server.answer = () => answer.given
    const second = savedAgain(name)
    await jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME)
    expect(mockStores[0].submitState()).toBe('pending')
    expect(mockRouter.push).not.toHaveBeenCalled()
    return {
        saves: () => {
            answer.saves()
            return second
        },
        refuses: () => {
            answer.refuses()
            return second
        },
    }
}

function held() {
    let saves = () => {}
    let refuses = () => {}
    const given = new Promise<void>((resolve, reject) => {
        saves = resolve
        refuses = () => reject(new Error('Refused by the test.'))
    })
    return { given, saves, refuses }
}

function savedAgain(name: string) {
    mockStores[0].setValue('name', name)
    return mockForms[0].onSubmit({ preventDefault: () => undefined })
}

function expectRefreshThenPush(href: string) {
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    expect(mockRouter.push).toHaveBeenCalledWith(href)
    expect(mockRouter.refresh.mock.invocationCallOrder[0]).toBeLessThan(mockRouter.push.mock.invocationCallOrder[0])
}

function WithPopUp({ remove, children }: { remove: (key: string | number) => void, children: ReactNode }) {
    return <PopUpContext.Provider value={{
        show: () => undefined,
        remove,
        keyOfCurrentNode: undefined,
        container: null,
    }}><InsidePopUpContext.Provider value="rename">{children}</InsidePopUpContext.Provider></PopUpContext.Provider>
}

function mockTakingForms<Args extends unknown[]>(args: Args): Args {
    const [type, props] = args
    if (type === 'form' && hasSubmit(props)) mockForms.push(props)
    return args
}

function hasSubmit(props: unknown): props is (typeof mockForms)[number] {
    return typeof props === 'object' && props !== null && 'onSubmit' in props && typeof props.onSubmit === 'function'
}
