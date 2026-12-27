import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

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
    import('./refreshFixtures'),
    import('@/components/Form/Form'),
    import('@/contexts/PopUp'),
    import('@/components/PopUp/PopUp'),
])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let answer: () => void

beforeEach(async () => {
    const [{ RenameWithFieldSubmitter, server }, { Form }, { default: PopUpProvider }, { default: PopUp }] = await loading
    server.answer = () => new Promise(resolve => {
        answer = resolve
    })
    mockRouter.refresh.mockClear()
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'] })
    page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="rename" showButtonContent="Åpne">
            <Form.Form submitter={RenameWithFieldSubmitter} closePopUpOnSuccess="rename" refreshOnSuccess />
        </PopUp>
    </PopUpProvider>)
    await page.press('Åpne')
    await page.typeIn(page.all('INPUT')[0], 'b')
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

test('a pop-up closed during its save and opened again stays open, with what was typed in it', async () => {
    await page.press('Opprett')
    await page.press('Lukk')
    await page.press('Åpne')
    await page.typeIn(page.all('INPUT')[0], 'c')
    await act(() => Promise.resolve(answer()))
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)

    await act(() => jest.advanceTimersByTimeAsync(5000))
    expect(propsOf(page.all('INPUT')[0]).value).toBe('c')
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
})

test('a pop-up closed after its save and opened again stays open', async () => {
    await page.press('Opprett')
    await act(() => Promise.resolve(answer()))
    await page.press('Lukk')
    await page.press('Åpne')

    await act(() => jest.advanceTimersByTimeAsync(5000))
    expect(page.all('FORM')).toHaveLength(1)
    expect(mockRouter.refresh).toHaveBeenCalledTimes(1)
})
