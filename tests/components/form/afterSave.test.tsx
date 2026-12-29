import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act, StrictMode } from 'react'
import type { ReactNode } from 'react'

const POP_UP_CLOSE_TIME = 2000

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }
const mockGiven = { router: mockRouter }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockGiven.router }))
jest.mock('../../../src/hooks/useDomainContext', () => ({
    __esModule: true,
    default: () => ({ path: '/committees/a/admin' }),
}))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([
    import('./refreshFixtures'),
    import('@/components/Form/Form'),
    import('@/contexts/PopUp'),
    import('@/components/PopUp/PopUp'),
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let answer: () => void

beforeEach(async () => {
    const [{ server }] = await loading
    server.answer = () => new Promise(resolve => {
        answer = resolve
    })
    mockRouter.refresh.mockClear()
    mockRouter.push.mockClear()
    mockGiven.router = mockRouter
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

describe('a form in a pop-up that closes after its save', () => {
    test('refreshes its page once, as the pop-up closes', async () => {
        await openedInPopUp(await renaming())
        await saved('b')
        expect(mockRouter.refresh).not.toHaveBeenCalled()

        await passed(POP_UP_CLOSE_TIME)
        expect(page.all('FORM').length).toBe(0)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    })

    test('closes it also when React runs the effects of the form twice, as in development', async () => {
        await openedInPopUp(await renaming(), { strict: true })
        await saved('b')
        await passed(POP_UP_CLOSE_TIME)
        expect(page.all('FORM').length).toBe(0)
    })

    test('refreshes with its move to another page, and not as the pop-up is closed by hand before it', async () => {
        await openedInPopUp(await renamingAndGoing())
        await saved('b')
        await page.press('Lukk')
        expect(page.all('FORM').length).toBe(0)
        expect(mockRouter.refresh).not.toHaveBeenCalled()

        await passed(SUCCESS_FEEDBACK_TIME)
        expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
        expect(mockRouter.push.mock.calls).toEqual([['/committees/b']])
    })

    test('refreshes by the router it was last given when the pop-up is closed by hand', async () => {
        const form = await renaming()
        await openedInPopUp(form)
        await saved('b')
        const given = { refresh: jest.fn(), push: jest.fn() }
        mockGiven.router = given
        await page.render(await inPopUp(form))
        await page.press('Lukk')
        expect(given.refresh).toHaveBeenCalledTimes(1)
        expect(mockRouter.refresh).not.toHaveBeenCalled()
    })
})

describe('a form that is still there when the pop-up it closes is gone', () => {
    test('takes input again once that pop-up has closed', async () => {
        await openedAndKept(await renaming())
        await saved('b')
        await passed(POP_UP_CLOSE_TIME - 1)
        expect(locked()).toBe(true)

        await passed(1)
        expect(locked()).toBe(false)
    })

    test('takes none until it has moved when its save leaves the page', async () => {
        await openedAndKept(await renamingAndGoing())
        await saved('b')
        await passed(SUCCESS_FEEDBACK_TIME - 1)
        expect(locked()).toBe(true)

        await passed(1)
        expect(locked()).toBe(false)
    })
})

test('what follows a save is as the form was given it when it was pressed', async () => {
    const [{ RenameWithFieldAndGoSubmitter }, { Form }] = await loading
    page = await mountedInFakeDocument(
        <Form.Form submitter={RenameWithFieldAndGoSubmitter} navigateWith="/committees" refreshOnSuccess />
    )
    await page.typeIn(page.all('INPUT')[0], 'b')
    await page.press('Opprett')
    await page.render(<Form.Form submitter={RenameWithFieldAndGoSubmitter} navigateWith="/groups" />)
    await act(() => Promise.resolve(answer()))
    await passed(SUCCESS_FEEDBACK_TIME)
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    expect(mockRouter.push.mock.calls).toEqual([['/committees/b']])
})

async function renaming() {
    const [{ RenameWithFieldSubmitter }, { Form }] = await loading
    return <Form.Form submitter={RenameWithFieldSubmitter} closePopUpOnSuccess refreshOnSuccess />
}

/** Goes to the page of the name saved, which is another than the form is on. */
async function renamingAndGoing() {
    const [{ RenameWithFieldAndGoSubmitter }, { Form }] = await loading
    return <Form.Form
        submitter={RenameWithFieldAndGoSubmitter}
        navigateWith="/committees"
        closePopUpOnSuccess
        refreshOnSuccess
    />
}

async function inPopUp(form: ReactNode) {
    const [, , { default: PopUpProvider }, { default: PopUp }] = await loading
    return <PopUpProvider><PopUp popUpKey="rename" showButtonContent="Åpne">{form}</PopUp></PopUpProvider>
}

async function openedInPopUp(form: ReactNode, { strict = false } = {}) {
    const shown = await inPopUp(form)
    page = await mountedInFakeDocument(strict ? <StrictMode>{shown}</StrictMode> : shown)
    await page.press('Åpne')
}

/** The form stays as its pop-up closes, since no `PopUp` is there to take it away. */
async function openedAndKept(form: ReactNode) {
    const [, , { default: PopUpProvider, InsidePopUpContext }] = await loading
    page = await mountedInFakeDocument(<PopUpProvider>
        <InsidePopUpContext.Provider value="rename">{form}</InsidePopUpContext.Provider>
    </PopUpProvider>)
}

async function saved(name: string) {
    await page.typeIn(page.all('INPUT')[0], name)
    await page.press('Opprett')
    await act(() => Promise.resolve(answer()))
}

function passed(milliseconds: number) {
    return act(() => jest.advanceTimersByTimeAsync(milliseconds))
}

function locked() {
    return propsOf(page.all('FORM')[0]).inert
}
