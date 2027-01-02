import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/committees' }) }))
const loading = Promise.all([import('./overOnceSavedFixtures'), import('@/components/Form/Form')])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(() => {
    mockRouter.push.mockClear()
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.restoreAllMocks()
    jest.useRealTimers()
})

test('a form that saves itself makes a new key for the values it has just saved, which are a new act', async () => {
    const [{ GuardedSubmitter, capabilities }, { Form }] = await loading
    const sent: { data: { name: string }, retryKey?: string }[] = []
    jest.spyOn(capabilities.guarded, 'action').mockImplementation(given => {
        sent.push(given)
        return Promise.resolve({ success: true, data: given.data })
    })
    await mount(<Form.Form submitter={GuardedSubmitter} autosave />)

    await typed('Kari')
    await leave()
    await typed('Ola')
    await typed('Kari')
    await leave()

    expect(sent.map(({ data }) => data.name)).toEqual(['Kari', 'Kari'])
    expect(sent[0].retryKey).toEqual(expect.any(String))
    expect(sent[1].retryKey).not.toBe(sent[0].retryKey)
})

test('a move still held back is made when the check refuses the next submit, as when the server does', async () => {
    const [{ RenameAndGoToTabSubmitter, capabilities }, { Form }] = await loading
    let answerLast: () => void = () => undefined
    jest.spyOn(capabilities.rename, 'action').mockImplementation(() => new Promise(resolve => {
        answerLast = () => resolve({ success: true, data: undefined })
    }))
    await mount(<Form.Form submitter={RenameAndGoToTabSubmitter} />)

    await typed('first')
    const first = await submitted()
    await act(() => Promise.resolve(answerLast()))
    await first.over
    await typed('throws')
    const second = await submitted()
    await act(() => jest.advanceTimersByTimeAsync(SUCCESS_FEEDBACK_TIME))
    await act(() => Promise.resolve(answerLast()))
    await expect(second.over).rejects.toThrow('Thrown by the test.')
    expect(mockRouter.push).not.toHaveBeenCalled()

    await typed('')
    const third = await submitted()
    await third.over
    expect(page.text()).toContain('Navnet er tomt')
    expect(mockRouter.push.mock.calls).toEqual([['/committees?tab=first']])
})

async function mount(form: ReactNode) {
    page = await mountedInFakeDocument(form)
}

function typed(name: string) {
    return page.typeIn(page.all('INPUT')[0], name)
}

function leave() {
    return page.tell(page.all('INPUT')[0], 'onBlur')
}

/** Submits the form, and gives when the submit is over, which the page is not told. */
async function submitted() {
    const { onSubmit } = propsOf(page.all('FORM')[0])
    if (!isHandler(onSubmit)) throw new Error('The form cannot be submitted.')
    let over: Promise<void> = Promise.resolve()
    await act(() => {
        over = onSubmit({ preventDefault: () => undefined })
        over.catch(() => undefined)
        return Promise.resolve()
    })
    return { over }
}

function isHandler(handler: unknown): handler is (event: { preventDefault: () => void }) => Promise<void> {
    return typeof handler === 'function'
}
