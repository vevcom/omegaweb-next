import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([
    import('./submitterFixtures'),
    import('@/components/Form/Form'),
    import('@/components/Submitter/Submitter'),
    import('@/contexts/PopUp'),
    import('@/components/PopUp/PopUp'),
    import('@/contexts/EditMode'),
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const [{ received }] = await loading
    received.rename.length = 0
    mockRouter.refresh.mockClear()
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

test('a form changed and pressed again while its pop-up closes sends nothing more', async () => {
    const [{ received }] = await loading
    await openedWith({})
    await saved('b')

    await page.typeIn(page.all('INPUT')[0], 'c')
    // The button has a check mark in place of its label.
    await page.pressEnterIn(page.all('INPUT')[0])
    expect(received.rename).toEqual([{ id: 1, name: 'b' }])
    expect(locked()).toBe(true)

    await act(() => jest.advanceTimersByTimeAsync(2000))
    expect(page.all('FORM')).toEqual([])
})

test('a form in a pop-up given a time of its own takes input until it closes', async () => {
    await openedWith({ closePopUpDelayMs: 20_000 })
    await saved('b')

    expect(locked()).toBe(false)
})

test('a form in a pop-up closes it when asked to', async () => {
    await opened(await renaming({ closePopUpOnSuccess: true }))
    await saved('b')
    await act(() => jest.advanceTimersByTimeAsync(2000))
    expect(page.all('FORM').length).toBe(0)
})

test('a form in a pop-up leaves it open when not asked to close it', async () => {
    await opened(await renaming({}))
    await saved('b')
    expect(locked()).toBe(false)

    await act(() => jest.advanceTimersByTimeAsync(5000))
    expect(page.all('FORM').length).toBe(1)
})

test('a form in the overlay of the edit mode closes it without being asked', async () => {
    const [, , , { default: PopUpProvider }, , { EditModeContext }] = await loading
    page = await mountedInFakeDocument(<EditModeContext.Provider value={{
        editMode: true,
        setEditMode: () => undefined,
        somethingToEdit: true,
        addEditableContent: () => undefined,
        removeEditableContent: () => undefined,
    }}>
        <PopUpProvider>{await renaming({ editMode: 'overlay' })}</PopUpProvider>
    </EditModeContext.Provider>)
    await page.press('Rediger')
    await saved('b')
    expect(locked()).toBe(true)

    await act(() => jest.advanceTimersByTimeAsync(2000))
    expect(page.all('FORM').length).toBe(0)
})

test('a form that stands in no pop-up closes none that is open beside it, and refreshes at once', async () => {
    const [, , , { default: PopUpProvider }, { default: PopUp }] = await loading
    page = await mountedInFakeDocument(<PopUpProvider>
        {await renaming({ closePopUpOnSuccess: true, refreshOnSuccess: true })}
        <PopUp popUpKey="beside" showButtonContent="Åpne">Ved siden av</PopUp>
    </PopUpProvider>)
    await page.press('Åpne')
    await saved('b')
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
    expect(locked()).toBe(false)

    await act(() => jest.advanceTimersByTimeAsync(5000))
    expect(page.text()).toContain('Ved siden av')
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
})

async function openedWith(given: { closePopUpDelayMs?: number }) {
    await opened(await renaming({ closePopUpOnSuccess: 'rename', ...given }))
}

async function opened(form: ReactNode) {
    const [, , , { default: PopUpProvider }, { default: PopUp }] = await loading
    page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="rename" showButtonContent="Åpne">{form}</PopUp>
    </PopUpProvider>)
    await page.press('Åpne')
}

async function renaming(given: {
    closePopUpOnSuccess?: string | boolean,
    closePopUpDelayMs?: number,
    refreshOnSuccess?: boolean,
    editMode?: 'overlay',
}) {
    const [{ RenameSubmitter }, { Form }, { Submitter }] = await loading
    const submitter = Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })
    return <Form.Form submitter={submitter} {...given} />
}

async function saved(name: string) {
    const [{ received }] = await loading
    await page.typeIn(page.all('INPUT')[0], name)
    await page.press('Opprett')
    expect(received.rename).toEqual([{ id: 1, name }])
}

function locked() {
    return propsOf(page.all('FORM')[0]).inert
}
