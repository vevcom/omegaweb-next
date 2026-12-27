import { mountedInFakeDocument, propsOf } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { SUCCESS_FEEDBACK_TIME } from '@/components/Form/constants'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act, Suspense, use, useState } from 'react'
import type { ReactNode } from 'react'

const mockSignedOut = { loading: false, session: Session.empty() }
const mockRouter = { refresh: jest.fn(), push: jest.fn() }
const mockHere = { path: '/steder/a' }

// The session, the router and the page the browser is on are read from providers a page has. The form is imported
// after the mocks.
jest.mock('../../../src/auth/session/useSession', () => ({ useSession: () => mockSignedOut }))
jest.mock('../../../src/hooks/useSiteRouter', () => ({ __esModule: true, default: () => mockRouter }))
jest.mock('../../../src/hooks/useDomainContext', () => ({ __esModule: true, default: () => mockHere }))
jest.mock('../../../src/auth/session/ServerSession', () => ({
    ServerSession: { fromNextAuth: () => Promise.resolve(mockSignedOut.session) },
}))
const loading = Promise.all([import('./submitterFixtures'), import('@/components/Form/Form')])

let page: Awaited<ReturnType<typeof mountedInFakeDocument>>
let arrive: (shown: string) => void

beforeEach(async () => {
    const [{ CreateSubmitter }, { Form }] = await loading
    jest.useFakeTimers()
    page = await mountedInFakeDocument(<Router>
        <Form.Form submitter={CreateSubmitter} props={{}} navigateWith="/steder" />
    </Router>)
})

afterEach(async () => {
    await page.unmount()
    jest.useRealTimers()
})

test('a form takes no input from a save that leaves the page until the new page is in place', async () => {
    await saved('b')
    expect(locked()).toBe(true)

    await passed(SUCCESS_FEEDBACK_TIME)
    expect(mockRouter.push).toHaveBeenCalledWith('/steder/b')
    expect(page.text()).toContain('gammel side')
    expect(locked()).toBe(true)

    await act(() => Promise.resolve(arrive('ny side')))
    expect(page.text()).toContain('ny side')
    expect(locked()).toBe(false)
})

test('a form whose save goes to the page it is on takes input all the while', async () => {
    await saved('a')
    expect(locked()).toBe(false)

    await passed(SUCCESS_FEEDBACK_TIME)
    expect(mockRouter.push).toHaveBeenLastCalledWith('/steder/a')
    expect(locked()).toBe(false)
})

async function saved(name: string) {
    await page.typeIn(page.all('INPUT')[0], name)
    await page.press('Opprett')
    expect(page.text()).toContain(`nøkkel ${name}`)
}

function locked() {
    return propsOf(page.all('FORM')[0]).inert
}

function passed(milliseconds: number) {
    return act(async () => {
        await jest.advanceTimersByTimeAsync(milliseconds)
    })
}

/** Shows the page pushed once it arrives, and until then the one before, as Next's router does. */
function Router({ children }: { children: ReactNode }) {
    const [coming, setComing] = useState<Promise<string>>()
    mockRouter.push.mockImplementation(() => setComing(new Promise(resolve => {
        arrive = resolve
    })))
    return <>
        <Suspense><Shown coming={coming} /></Suspense>
        {children}
    </>
}

function Shown({ coming }: { coming: Promise<string> | undefined }) {
    return <p>{coming ? use(coming) : 'gammel side'}</p>
}
