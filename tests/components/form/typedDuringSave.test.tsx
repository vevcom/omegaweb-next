import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }

// The session, the router and the domain are read from providers a page has. What renders is imported after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => ({}) }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => ({ path: '/' }) }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([import('./refreshFixtures'), import('@/components/Form/Form')])
let page: Awaited<ReturnType<typeof mountedInFakeDocument>>

afterEach(async () => {
    await page.unmount()
})

test('the form\'s own button is available as the success shows once something was typed during the save', async () => {
    const [{ RenameWithFieldSubmitter, server }, { Form }] = await loading
    let answer = () => {}
    server.answer = () => new Promise(resolve => {
        answer = resolve
    })
    page = await mountedInFakeDocument(<Form.Form submitter={RenameWithFieldSubmitter} />)
    await page.typeIn(page.all('INPUT')[0], 'b')
    const saving = page.press('Opprett')
    await act(() => new Promise(resolve => setTimeout(resolve)))
    expect(unavailable()).toBe(true)

    await page.typeIn(page.all('INPUT')[0], 'c')
    answer()
    await saving
    expect(unavailable()).toBe(false)
})

function unavailable() {
    return propsOf(page.all('BUTTON')[0])['aria-disabled']
}
