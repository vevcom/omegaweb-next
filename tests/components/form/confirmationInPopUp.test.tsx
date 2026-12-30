import { mountedInFakeDocument } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { DomainContext } from '@/lib/sites/context'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockDomain = DomainContext.fromAppPath('omega.ntnu.no', '/')

// The session, the router and the domain are read from providers a page has, so they are given by mocks. What renders
// a form is imported after them.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: jest.fn(), push: jest.fn() }),
}))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockDomain }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([
    import('./submitFixtures'),
    import('@/components/Form/Form'),
    import('@/components/PopUp/PopUp'),
    import('@/contexts/PopUp'),
])

beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask'] })
})

afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
})

// The browser gives the focus back to what is within reach, and what opened the pop-up is not while the question stands.
test('a question answered with yes is closed well before the pop-up it was asked in', async () => {
    const [{ ConfirmedSubmitter }, { Form }, { default: PopUp }, { default: PopUpProvider }] = await loading
    const page = await mountedInFakeDocument(<PopUpProvider>
        <PopUp popUpKey="publish" showButtonContent="Innstillinger">
            <Form.Form
                submitter={ConfirmedSubmitter}
                defaultValues={{ title: 'Fest' }}
                submitButton={false}
                closePopUpOnSuccess
            />
        </PopUp>
    </PopUpProvider>)
    const openAfter = async (ms: number) => {
        await act(() => jest.advanceTimersByTimeAsync(ms))
        return page.all('DIALOG').length
    }
    await page.press('Innstillinger')
    await page.press('Varsle')
    expect(await openAfter(0)).toBe(2)

    await page.press('Ja')
    expect(await openAfter(500)).toBe(2)
    expect(await openAfter(1000)).toBe(1)
    expect(await openAfter(1000)).toBe(0)
    await page.unmount()
})

test.each([
    ['open', [], 'Lukk'],
    ['closed', ['Lukk'], 'Innstillinger'],
])('the focus goes to the list when a row goes with its pop-up %s', async (_name, presses, focused) => {
    const [, , { default: PopUp }, { default: PopUpProvider }] = await loading
    const list = (rows: ReactNode) => <PopUpProvider><main><ul>{rows}</ul></main></PopUpProvider>
    const page = await mountedInFakeDocument(list(<PopUp popUpKey="row" showButtonContent="Innstillinger">Tekst</PopUp>))
    for (const pressed of ['Innstillinger', ...presses]) await page.press(pressed)
    expect(page.focused()).toBe(`BUTTON ${focused}`)

    await page.render(list(null))
    expect(page.focused()).toBe('UL')
    await page.unmount()
})
