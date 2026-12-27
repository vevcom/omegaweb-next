import { mountedInFakeDocument, propsOf, textOf } from 'tests/fakeDocument'
import CabinCalendar from '@/app/(omegaweb)/cabin/book/CabinCalendar'
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals'
import { act } from 'react'
import type { DateRange } from '@/app/(omegaweb)/cabin/book/CabinCalendar'
import type { BookingFiltered } from '@/services/cabin/booking/types'

const march = (date: number) => new Date(Date.UTC(2026, 2, date))
const booking: BookingFiltered = { type: 'CABIN', start: march(20), end: march(23) }

const lateOnThe10th = new Date('2026-03-10T22:30:00Z')
const earlyOnThe11th = new Date('2026-03-10T23:30:00Z')

let calendar: Awaited<ReturnType<typeof mountedInFakeDocument>>
let picked: DateRange[]

beforeEach(() => {
    // React renders by what is not faked here.
    jest.useFakeTimers({ now: lateOnThe10th, doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] })
    picked = []
})

afterEach(async () => {
    await calendar.unmount()
    jest.useRealTimers()
})

describe('the cabin\'s calendar, given its bookings anew', () => {
    test('marks the days of one that has come, and lets no stay start on them', async () => {
        calendar = await mountedInFakeDocument(calendarOf([]))
        expect([20, 21, 22, 23].filter(isMarked)).toEqual([])

        await calendar.render(calendarOf([booking]))

        expect([19, 20, 21, 22, 23, 24].filter(isMarked)).toEqual([20, 21, 22, 23])
        await press(21)
        expect(picked).toEqual([])
    })

    test('no longer marks the days of one that is gone, and lets a stay start on them', async () => {
        calendar = await mountedInFakeDocument(calendarOf([booking]))

        await calendar.render(calendarOf([]))

        expect([20, 21, 22, 23].filter(isMarked)).toEqual([])
        await press(21)
        expect(picked).toEqual([{ start: march(21), end: undefined }])
    })

    test('keeps the days chosen', async () => {
        calendar = await mountedInFakeDocument(calendarOf([]))
        await press(12)

        await calendar.render(calendarOf([booking]))

        await press(14)
        expect(picked.at(-1)).toEqual({ start: march(12), end: march(14) })
    })

    test('adds nothing to the list it is given, however often it is rendered and pressed', async () => {
        const bookings = [booking]
        calendar = await mountedInFakeDocument(calendarOf(bookings))
        await press(12)
        await calendar.render(calendarOf(bookings))
        await press(14)

        expect(bookings).toEqual([booking])
    })
})

describe('the cabin\'s calendar, left open past midnight in Oslo', () => {
    beforeEach(async () => {
        calendar = await mountedInFakeDocument(calendarOf([]))
        jest.setSystemTime(earlyOnThe11th)
    })

    test('lets no stay start on the day that was today', async () => {
        await press(10)
        expect(picked).toEqual([])

        await press(11)
        expect(picked).toEqual([{ start: march(11), end: undefined }])
    })

    test('marks that day as past when it is rendered again', async () => {
        expect(isMarkedWhole(10)).toBe(false)

        await calendar.render(calendarOf([]))

        expect(isMarkedWhole(10)).toBe(true)
        expect(isMarkedWhole(11)).toBe(false)
    })
})

/** Of March alone, since the release ends in it. */
function calendarOf(bookings: BookingFiltered[]) {
    return <CabinCalendar
        startDate={lateOnThe10th}
        bookingUntil={march(30)}
        bookings={bookings}
        intervalChangeCallback={range => picked.push(range)}
    />
}

function press(date: number) {
    const { onMouseDown } = propsOf(dayOf(date))
    if (!isHandler(onMouseDown)) throw new Error('The day cannot be pressed.')
    return act(() => Promise.resolve(onMouseDown()))
}

function isMarked(date: number) {
    return colourOf(date).includes('bg-error')
}

/** A day a booking starts or ends on is marked by half. */
function isMarkedWhole(date: number) {
    return colourOf(date).includes('[&>*]:bg-error')
}

function colourOf(date: number) {
    const [, colour] = dayOf(date).parentNode?.children ?? []
    return String(propsOf(colour).className)
}

function dayOf(date: number) {
    const day = calendar.all('DIV').find(node => isHandler(propsOf(node).onMouseDown) && textOf(node) === String(date))
    if (!day) throw new Error(`No ${date} in the calendar.`)
    return day
}

function isHandler(value: unknown): value is () => void {
    return typeof value === 'function'
}
