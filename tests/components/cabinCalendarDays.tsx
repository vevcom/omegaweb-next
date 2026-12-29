import { below, mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import CabinCalendar from '@/app/(omegaweb)/cabin/book/CabinCalendar'
import { startsBeforeEndAndNotInThePast } from '@/services/cabin/booking/schemas'
import { afterEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { DateRange } from '@/app/(omegaweb)/cabin/book/CabinCalendar'
import type { BookingFiltered } from '@/services/cabin/booking/types'

type Node = Parameters<typeof propsOf>[0]
type Month = { name: string, days: Node[], weekdays: number[] }

const midnightUtc = (day: string) => new Date(`${day}T00:00:00Z`)

const aroundMidnightInOslo = [
    { now: '2026-02-10T22:30:00Z', today: '2026-02-10', at: '23:30 in the winter' },
    { now: '2026-02-10T23:30:00Z', today: '2026-02-11', at: '00:30 in the winter' },
    { now: '2026-07-14T21:30:00Z', today: '2026-07-14', at: '23:30 in the summer' },
    { now: '2026-07-14T22:30:00Z', today: '2026-07-15', at: '00:30 in the summer' },
    { now: '2026-03-28T23:30:00Z', today: '2026-03-29', at: '00:30 the night the clock is set forward' },
    { now: '2026-03-29T21:30:00Z', today: '2026-03-29', at: '23:30 the day the clock is set forward' },
    { now: '2026-03-29T22:30:00Z', today: '2026-03-30', at: '00:30 the day after the clock is set forward' },
    { now: '2026-10-24T22:30:00Z', today: '2026-10-25', at: '00:30 the night the clock is set back' },
    { now: '2026-10-25T22:30:00Z', today: '2026-10-25', at: '23:30 the day the clock is set back' },
    { now: '2026-10-25T23:30:00Z', today: '2026-10-26', at: '00:30 the day after the clock is set back' },
]

const clockChanges = [
    { change: 'forward', now: '2026-03-20T12:00:00Z', month: 'Mars', start: '2026-03-28', end: '2026-03-30' },
    { change: 'back', now: '2026-10-20T12:00:00Z', month: 'Oktober', start: '2026-10-24', end: '2026-10-26' },
]

/** The tests of the days the calendar shows, for a file to run in the zone of its reader. */
export function describeCabinCalendarDays() {
    let calendar: Awaited<ReturnType<typeof mountedInFakeDocument>>
    let picked: DateRange[]

    afterEach(async () => {
        await calendar.unmount()
        jest.useRealTimers()
    })

    describe(`the cabin's calendar, read in ${Intl.DateTimeFormat().resolvedOptions().timeZone}`, () => {
        test.each(aroundMidnightInOslo)('at $at in Oslo, lets a stay start on $today and no day before', async ({
            now, today,
        }) => {
            await openCalendar({ now })
            const [{ days }] = months()
            const date = midnightUtc(today).getUTCDate()

            await press(days[date - 2])
            expect(picked).toEqual([])

            await press(days[date - 1])
            await press(days[date])
            expect(textOf(days[date - 1])).toBe(String(date))
            expect(picked[0]).toEqual({ start: midnightUtc(today), end: undefined })
            expect(serverTakes(picked[1])).toBe(true)
        })

        test('starts with the month it is in Oslo', async () => {
            await openCalendar({ now: '2026-01-31T22:30:00Z' })
            expect(months()[0].name).toBe('Januar')
            await calendar.unmount()

            await openCalendar({ now: '2026-01-31T23:30:00Z' })
            expect(months()[0].name).toBe('Februar')
        })

        test('is of the month it is in Oslo when nothing is released', async () => {
            await openCalendar({ now: '2026-01-31T23:30:00Z', until: '2026-01-31T23:30:00Z' })

            expect(months().map(({ name, days }) => [name, days.length])).toEqual([['Februar', 28]])
        })

        test('has each day of the year once, under its weekday', async () => {
            await openCalendar({ now: '2026-01-15T12:00:00Z', until: '2026-12-01' })

            expect(months().map(({ days }) => days.map(textOf))).toEqual(
                [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map(daysTo)
            )
            // 1 January 2026 is a Thursday.
            expect(months().flatMap(({ weekdays }) => weekdays)).toEqual(
                Array.from({ length: 365 }, (_, index) => (index + 3) % 7)
            )
        })

        test.each(clockChanges)('picks the days pressed across the night the clock is set $change', async ({
            now, month, start, end,
        }) => {
            await openCalendar({ now })

            await pressDate(month, midnightUtc(start).getUTCDate())
            await pressDate(month, midnightUtc(end).getUTCDate())

            expect(picked.at(-1)).toEqual({ start: midnightUtc(start), end: midnightUtc(end) })
        })

        test('lets a stay start on the day a booking ends, and on no booked day', async () => {
            await openCalendar({
                now: '2026-03-20T12:00:00Z',
                bookings: [{ type: 'CABIN', start: midnightUtc('2026-03-28'), end: midnightUtc('2026-03-30') }],
            })

            await pressDate('Mars', 28)
            await pressDate('Mars', 29)
            expect(picked).toEqual([])

            await pressDate('Mars', 30)
            expect(picked).toEqual([{ start: midnightUtc('2026-03-30'), end: undefined }])
        })

        test('lets a stay end on the day the release ends, and on no later one', async () => {
            await openCalendar({ now: '2026-03-20T12:00:00Z', until: '2026-03-30' })
            await pressDate('Mars', 28)

            await pressDate('Mars', 31)
            expect(picked).toHaveLength(1)

            await pressDate('Mars', 30)
            expect(picked.at(-1)).toEqual({ start: midnightUtc('2026-03-28'), end: midnightUtc('2026-03-30') })
        })
    })

    async function openCalendar({ now, until = '2026-12-01', bookings = [] }: {
        now: string,
        until?: string,
        bookings?: BookingFiltered[],
    }) {
        // React renders by what is not faked here.
        jest.useFakeTimers({ now: new Date(now), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })
        picked = []
        calendar = await mountedInFakeDocument(<CabinCalendar
            startDate={new Date()}
            bookingUntil={new Date(until)}
            bookings={bookings}
            intervalChangeCallback={range => picked.push(range)}
        />)
    }

    /** The months as they stand below each other, each a heading with its weeks under it. */
    function months() {
        const headingsAndWeeks = calendar.all('H2')[0].parentNode?.children ?? []
        return headingsAndWeeks.reduce<Month[]>((shown, node) => {
            if (node.nodeName === 'H2') return [...shown, { name: textOf(node), days: [], weekdays: [] }]
            const month = shown.at(-1)
            if (!month) return shown

            const places = node.children?.[1].children ?? []
            places.forEach((place, weekday) => {
                const day = below(place).find(isDay)
                if (!day) return
                month.days.push(day)
                month.weekdays.push(weekday)
            })
            return shown
        }, [])
    }

    function pressDate(monthName: string, date: number) {
        const day = months().find(({ name }) => name === monthName)?.days.find(node => textOf(node) === String(date))
        if (!day) throw new Error(`No ${date} in ${monthName}.`)
        return press(day)
    }
}

function press(day: Node) {
    const { onMouseDown } = propsOf(day)
    if (!isHandler(onMouseDown)) throw new Error('The day cannot be pressed.')
    return act(() => Promise.resolve(onMouseDown()))
}

function isDay(node: Node) {
    return isHandler(propsOf(node).onMouseDown)
}

function isHandler(value: unknown): value is () => void {
    return typeof value === 'function'
}

function serverTakes({ start, end }: DateRange) {
    return start !== undefined && end !== undefined && startsBeforeEndAndNotInThePast({ start, end })
}

function daysTo(last: number) {
    return Array.from({ length: last }, (_, index) => String(index + 1))
}
