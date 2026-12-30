import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, Suspense, use, useState } from 'react'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ path: '/committees/a/admin' }),
}))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([import('./refreshFixtures'), import('@/components/Form/Form')])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let answer: { saves: () => void, refuses: () => void }
let arrive: () => void

beforeEach(async () => {
    const [{ server }] = await loading
    server.answer = () => new Promise((resolve, reject) => {
        answer = { saves: resolve, refuses: () => reject(new Error('Refused by the test.')) }
    })
    mockRouter.refresh.mockReset()
    mockRouter.push.mockReset()
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

// The last save is remembered between the tests by what it started from, so each starts from a name of its own.
describe('a form with a save bar mounted again while the save of the one before is under way', () => {
    test('shows on its own button that it waits', async () => {
        await savingAndGone('shown')
        await page.render(await renaming('shown'))
        expect(waits()).toBe(true)

        await answered(answer.saves)
        expect(waits()).toBe(false)
    })

    test('waits for the answer, reads the page again once and is then open', async () => {
        await savingAndGone('saved')
        await page.render(await renaming('saved'))
        expect(locked()).toBe(true)

        await answered(answer.saves)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(locked()).toBe(false)
    })

    test('waits until the page it reads again is there', async () => {
        await savingAndGone('read again')
        await page.render(<Router>{await renaming('read again')}</Router>)
        await answered(answer.saves)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(locked()).toBe(true)

        await act(() => Promise.resolve(arrive()))
        expect(locked()).toBe(false)
    })

    test('is open once that save is refused, and one mounted after that waits for nothing', async () => {
        await savingAndGone('refused')
        await page.render(await renaming('refused'))
        await answered(answer.refuses)
        expect(locked()).toBe(false)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)

        await page.render(null)
        await page.render(await renaming('refused'))
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    })

    test('waits until the save has moved when it leaves the page', async () => {
        const [{ RenameWithFieldAndGoSubmitter }, { Form }] = await loading
        const form = <Form.Form
            submitter={RenameWithFieldAndGoSubmitter}
            navigateWith="/committees"
            saveBar
            defaultValues={{ name: 'leaves' }}
        />
        page = await mountedInFakeDocument(form)
        await savedAndGone()
        await page.render(form)
        await answered(answer.saves)
        await passed(SUCCESS_FEEDBACK_TIME - 1)
        expect(locked()).toBe(true)
        expect(mockRouter.push).not.toHaveBeenCalled()

        await passed(1)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/b']])
        expect(locked()).toBe(false)
    })

    test('does not wait when it starts from other values', async () => {
        await savingAndGone('older')
        await page.render(await renaming('newer'))
        expect(locked()).toBe(false)
    })

    test('does not wait when it has no save bar', async () => {
        const [{ RenameWithFieldSubmitter }, { Form }] = await loading
        await savingAndGone('no bar')
        await page.render(<Form.Form submitter={RenameWithFieldSubmitter} defaultValues={{ name: 'no bar' }} />)
        expect(waits()).toBe(false)
    })

    test('reads no page again when it is gone too by the answer', async () => {
        await savingAndGone('gone too')
        await page.render(await renaming('gone too'))
        await page.render(null)
        await answered(answer.saves)
        expect(mockRouter.refresh).not.toHaveBeenCalled()
    })
})

test('a form with a save bar takes no input after its save until the page it refreshes is there', async () => {
    page = await mountedInFakeDocument(<Router>{await renaming('refreshes', { refreshOnSuccess: true })}</Router>)
    await page.typeIn(page.all('INPUT')[0], 'b')
    await page.press('Opprett')
    await answered(answer.saves)
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    expect(locked()).toBe(true)

    await act(() => Promise.resolve(arrive()))
    expect(locked()).toBe(false)
})

test('the button of a save bar cannot be pressed with nothing unsaved, but for while its success shows', async () => {
    page = await mountedInFakeDocument(await renaming('held'))
    expect(ownButton().disabled).toBe(true)

    await page.typeIn(page.all('INPUT')[0], 'b')
    expect(ownButton().disabled).toBe(false)
    await page.press('Opprett')
    await answered(answer.saves)
    expect(page.text()).toContain('Alt er lagret.')
    expect(ownButton().disabled).toBe(false)

    await passed(SUCCESS_FEEDBACK_TIME)
    expect(ownButton().disabled).toBe(true)
})

async function renaming(name: string, given: { refreshOnSuccess?: boolean } = {}) {
    const [{ RenameWithFieldSubmitter }, { Form }] = await loading
    return <Form.Form submitter={RenameWithFieldSubmitter} saveBar defaultValues={{ name }} {...given} />
}

async function savingAndGone(name: string) {
    page = await mountedInFakeDocument(await renaming(name))
    await savedAndGone()
}

async function savedAndGone() {
    await page.typeIn(page.all('INPUT')[0], 'b')
    await page.press('Opprett')
    await page.render(null)
}

function answered(answers: () => void) {
    return act(() => Promise.resolve(answers()))
}

function passed(milliseconds: number) {
    return act(() => jest.advanceTimersByTimeAsync(milliseconds))
}

function locked() {
    return propsOf(page.all('FORM')[0]).inert
}

/** Whether the button waits, as it does in a form with no save bar, which is not locked. */
function waits() {
    return ownButton()['aria-disabled']
}

/** The last button of the form, after "Forkast", found by its place since a spinner takes its label's while it waits. */
function ownButton() {
    return propsOf(page.all('BUTTON').slice(-1)[0])
}

/** Shows the page read again once it arrives, and until then the one before, as Next's router does. */
function Router({ children }: { children: ReactNode }) {
    const [coming, setComing] = useState<Promise<string>>()
    mockRouter.refresh.mockImplementation(() => setComing(new Promise(resolve => {
        arrive = () => resolve('ny side')
    })))
    return <>
        <Suspense><Shown coming={coming} /></Suspense>
        {children}
    </>
}

function Shown({ coming }: { coming: Promise<string> | undefined }) {
    return <p>{coming ? use(coming) : 'gammel side'}</p>
}
