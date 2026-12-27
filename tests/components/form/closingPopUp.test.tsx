import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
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
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

beforeEach(async () => {
    const [{ received }] = await loading
    received.rename.length = 0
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
    expect(textOf(page.focused())).toBe('Åpne')
})

test('a form in a pop-up given a time of its own takes input until it closes', async () => {
    await openedWith({ closePopUpDelayMs: 20_000 })
    await saved('b')

    expect(locked()).toBe(false)
})

async function openedWith(given: { closePopUpDelayMs?: number }) {
    const [{ RenameSubmitter }, { Form }, { Submitter }, { default: PopUpProvider }, { default: PopUp }] = await loading
    const submitter = Submitter.bind(RenameSubmitter, { params: { id: 1 }, authorizerData: { allowed: true } })
    page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="rename" showButtonContent="Åpne">
            <Form.Form submitter={submitter} closePopUpOnSuccess="rename" {...given} />
        </PopUp>
    </PopUpProvider>)
    await page.press('Åpne')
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
