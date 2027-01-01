import { mountedInFakeDocument } from 'tests/fakeDocument'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const releaseTime = new Date('2030-03-01T18:00:00Z')
const openedAt = new Date(releaseTime.getTime() - 3_000)
const revueHref = revueYearRoutes.revue({ year: 2030 }).href

const mockRefresh = jest.fn()
const mockPush = jest.fn()

// Mounted outside an app there is no router. The countdown is imported after the mock.
jest.mock('../../src/hooks/useSiteRouter', () => ({
    __esModule: true,
    default: () => ({ refresh: mockRefresh, push: mockPush }),
}))
const loading = import('@/app/(revue)/revue/[year]/teaser/RevueCountDown')

let unmount: () => Promise<void>

beforeEach(async () => {
    await loading
    mockRefresh.mockReset()
    mockPush.mockReset()
    jest.useFakeTimers({ now: openedAt })
})

afterEach(async () => {
    await unmount()
    jest.useRealTimers()
})

test.each([
    ['right', 0],
    ['five minutes behind', -5 * 60_000],
    ['five minutes ahead', 5 * 60_000],
])('goes to the revue once the server says it is released, and not before, by a clock that is %s', async (_which, off) => {
    jest.setSystemTime(openedAt.getTime() + off)
    const page = await opened({ released: false })
    await wait(1_000)
    expect(page.text()).toBe('00dager00timer00minutter02sekunder')
    await wait(1_750)
    expect(mockRefresh).toHaveBeenCalledTimes(1)

    await wait(250)
    expect(page.text()).toBe('00dager00timer00minutter00sekunder')
    expect(mockRefresh).toHaveBeenCalledTimes(2)
    await wait(10_000)
    expect(mockRefresh).toHaveBeenCalledTimes(4)
    expect(mockPush).not.toHaveBeenCalled()

    await page.serverSays({ released: true, renderedAt: new Date() })
    expect(mockPush).toHaveBeenCalledWith(revueHref)
    expect(page.text()).toBe('')
})

test('a page the browser has kept counts right once it is read anew', async () => {
    const tenMinutes = 10 * 60_000
    const page = await opened({ released: false, renderedAt: new Date(openedAt.getTime() - tenMinutes) })
    await wait(1_000)
    expect(page.text()).toBe('00dager00timer10minutter02sekunder')
    expect(mockRefresh).toHaveBeenCalledTimes(1)

    await page.serverSays({ released: false, renderedAt: new Date() })
    await wait(1_000)
    expect(page.text()).toBe('00dager00timer00minutter01sekunder')
})

test.each([
    ['earlier', 60_000, 10_000],
    ['later', 10_000, 60_000],
])('a release that is moved %s on an open page is asked for at its new time', async (_way, before, after) => {
    const inTime = (time: number) => new Date(openedAt.getTime() + time)
    const page = await opened({ released: false, releaseTime: inTime(before) })
    await wait(1_000)
    await page.serverSays({ released: false, releaseTime: inTime(after), renderedAt: new Date() })

    await wait(after - 1_250)
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    await wait(250)
    expect(mockRefresh).toHaveBeenCalledTimes(2)
    await wait(5_000)
    expect(mockRefresh).toHaveBeenCalledTimes(3)
})

test('a release that is cleared on an open page is asked for no more', async () => {
    const page = await opened({ released: false })
    await wait(1_000)
    await page.serverSays({ released: false, releaseTime: null })
    await wait(10_000)

    expect(page.text()).toBe('')
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(mockPush).not.toHaveBeenCalled()
})

test('a page opened after the release is left where it is', async () => {
    const page = await opened({ released: true })
    await wait(10_000)

    expect(page.text()).toBe('')
    expect(mockRefresh).not.toHaveBeenCalled()
    expect(mockPush).not.toHaveBeenCalled()
})

type FromServer = { released: boolean, renderedAt?: Date, releaseTime?: Date | null }

async function opened(atFirst: FromServer) {
    const { default: RevueCountDown } = await loading
    /** As the teaser's page has it, which has no countdown while no release time is set. */
    const countDown = ({ released, renderedAt = openedAt, releaseTime: time = releaseTime }: FromServer) => (
        <>{time && (
            <RevueCountDown releaseTime={time} renderedAt={renderedAt} released={released} revueHref={revueHref} />
        )}</>
    )
    const page = await mountedInFakeDocument(countDown(atFirst))
    unmount = page.unmount
    return {
        text: () => page.text().replace(/\s+/g, ''),
        serverSays: (answer: FromServer) => page.render(countDown(answer)),
    }
}

async function wait(time: number) {
    for (let waited = 0; waited < time; waited += 250) await act(() => jest.advanceTimersByTimeAsync(250))
}
