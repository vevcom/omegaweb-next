import { mountedInFakeDocument } from 'tests/fakeDocument'
import { Session } from '@/auth/session/Session'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const deadline = Date.UTC(2026, 7, 20, 12)
const mockSession = {
    loading: false,
    session: Session.fromJsObject({ user: null, permissions: ['APPLICATION_USE'], memberships: [] }),
}
const mockCount = jest.fn<(input: unknown) => Promise<unknown>>()

// The session is read from a provider a page has, and the action needs a request. The countdown is imported after the
// mocks, since an import at the top is run before them.
jest.mock('../../src/auth/session/useSession', () => ({ useSession: () => mockSession }))
jest.mock('../../src/app/_capabilities/applications/periods/actions', () => ({
    readNumberOfApplicationsAction: (input: unknown) => mockCount(input),
}))
const loading = import('@/app/(omegaweb)/applications/[periodName]/countdown/FinalCountdown')

let unmount: () => Promise<void>
let stored: number
let countedAt: number[]

beforeEach(async () => {
    await loading
    stored = 3
    countedAt = []
    mockCount.mockImplementation(() => {
        countedAt.push(Date.now() - deadline)
        return Promise.resolve({ success: true, data: stored })
    })
    jest.useFakeTimers({ now: deadline - 12_000 })
})

afterEach(async () => {
    await unmount()
    jest.useRealTimers()
})

test('the applications are counted every other second up to the deadline, while the seconds are shown', async () => {
    const page = await opened()
    await page.waitUntil(-1)

    expect(countedAt).toEqual([-10_000, -8_000, -6_000, -4_000, -2_000])
    expect(page.text()).toMatch(/^\d$/)
    expect(mockCount).toHaveBeenLastCalledWith({ params: { name: 'Høst' } })
})

test('an application sent just before the deadline is in the number, also when it takes some seconds to store', async () => {
    const page = await opened()
    await page.waitUntil(-100)
    stored = 4
    await page.waitUntil(3_000)
    expect(page.text()).toBe('4 søknader')

    stored = 5
    await page.waitUntil(6_000)
    expect(page.text()).toBe('5 søknader')
})

test('the number is shown as soon when an application comes in before each count', async () => {
    mockCount.mockImplementation(() => Promise.resolve({ success: true, data: ++stored }))
    const page = await opened()
    await page.waitUntil(700)

    expect(page.text()).toMatch(/søknader$/)
})

test('the counting ends once a count begun a minute after the deadline is in', async () => {
    const page = await opened()
    await page.waitUntil(59_000)
    mockCount.mockImplementationOnce(() => Promise.resolve({ success: false, errorCode: 'UNKNOWN ERROR' }))
    stored = 4
    await page.waitUntil(5 * 60_000)

    expect(countedAt.filter(at => at > 58_000)).toEqual([62_000])
    expect(page.text()).toBe('4 søknader')
})

/** The countdown opened twelve seconds before the deadline, as its page does. */
async function opened() {
    const { default: FinalCountdown } = await loading
    const page = await mountedInFakeDocument(<FinalCountdown periodName="Høst" end={new Date(deadline)} />)
    unmount = page.unmount
    return {
        text: () => page.text().replace(/\s+/g, ' '),
        /** Lets the time run to so long after the deadline, with a render for each step of it, as in a browser. */
        waitUntil: async (afterDeadline: number) => {
            while (Date.now() < deadline + afterDeadline) {
                const step = Math.min(50, deadline + afterDeadline - Date.now())
                await act(() => jest.advanceTimersByTimeAsync(step))
            }
        },
    }
}
