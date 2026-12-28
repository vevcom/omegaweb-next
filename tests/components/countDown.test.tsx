import { mountedInFakeDocument } from 'tests/fakeDocument'
import CountDown from '@/components/CountDown/CountDown'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { act } from 'react'

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

beforeEach(() => {
    jest.useFakeTimers()
})

afterEach(() => {
    jest.useRealTimers()
})

test.each([
    [DAY, '1 dag'],
    [2 * DAY, '2 dager'],
    [HOUR + MINUTE + SECOND, '1 time 1 minutt 1 sekund'],
    [2 * HOUR, '2 timer 0 minutter 0 sekunder'],
])('%d milliseconds left are written "%s"', async (left, words) => {
    const firstTick = 100
    const page = await mountedInFakeDocument(<CountDown referenceDate={new Date(Date.now() + firstTick + left)} />)
    await act(() => jest.advanceTimersByTimeAsync(firstTick))
    expect(page.text()).toBe(words)
    await page.unmount()
})
