'use client'
import { dateInInterval, dateLessThan, datesEqual, getWeekNumber } from '@/lib/dates/comparison'
import { osloDay } from '@/lib/dates/oslo'
import React, { useState } from 'react'
import type { BookingFiltered } from '@/services/cabin/booking/types'
import type { ReactNode } from 'react'

const WEEKDAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn']
const MONTHS = [
    'Januar',
    'Februar',
    'Mars',
    'April',
    'Mai',
    'Juni',
    'Juli',
    'August',
    'September',
    'Oktober',
    'November',
    'Desember'
]

enum Selection {
    'START',
    'END',
    'INRANGE'
}

const weekClassName = 'w-full flex flex-row flex-nowrap'
const dayClassName = 'relative min-h-[2.3rem]'

const selectionClassNames: Record<Selection, string> = {
    [Selection.START]: `
        before:absolute before:top-0 before:right-0 before:size-full before:bg-primary before:rounded-l-[10px]
    `,
    [Selection.END]: `
        before:absolute before:top-0 before:left-0 before:size-full before:bg-primary before:rounded-r-[10px]
    `,
    [Selection.INRANGE]: 'bg-[color-mix(in_srgb,var(--color-primary),white_30%)]',
}

const bookingSelectionClassNames: Record<Selection, string> = {
    [Selection.START]: '[&>:last-child]:bg-error',
    [Selection.END]: '[&>:first-child]:bg-error',
    [Selection.INRANGE]: '[&>*]:bg-error',
}

type Day = {
    date: Date,
    selection?: Selection,
    bookingSelection?: Selection,
}

type Week = {
    days: (Day | null)[],
    number: number,
}

export type DateRange = {
    start?: Date,
    end?: Date,
}

function createNullArray(num: number): null[] {
    return Array.from({ length: num }).map(() => null)
}

/**
 * Generate data in teh calendar.
 * This includes generating a n array of weeks,
 * Where the week contains all the days in the week, and the state of that day
 * The state of the day can be beginning, end or middle of a range.
 * And a range can have different types
 * Every day is one of Oslo's, as midnight UTC, whichever zone the calendar is read in.
 */
function generateCalendarData(
    from: Date,
    until: Date,
    dateRange: DateRange,
    bookings: BookingFiltered[]
): (Week | string)[] {
    const startDate = osloDay(from)
    const endDate = osloDay(until)
    const firstDayOfMonth = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1))

    const stopAtMonth = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth() + 1, 1))


    const firstDayOfFirstWeek = new Date(firstDayOfMonth)

    // This will change Sunday to 6, and Monday to 0
    const dayOfWeek = firstDayOfMonth.getUTCDay() === 0 ? 6 : firstDayOfMonth.getUTCDay() - 1

    const firstDayOfFirstWeekOffset = firstDayOfMonth.getUTCDate() - dayOfWeek
    firstDayOfFirstWeek.setUTCDate(firstDayOfFirstWeekOffset)

    const ret: (Week | string)[] = []

    // The month before the first one, which is December before January.
    let lastMonth = (firstDayOfMonth.getUTCMonth() + 11) % 12

    for (let i = 0; i < 100; i++) {
        const mondayDate = new Date(firstDayOfFirstWeek)
        mondayDate.setUTCDate(mondayDate.getUTCDate() + 7 * i)

        let days: (Day | null)[] = []

        for (let j = 0; j < 7; j++) {
            const thisDate = new Date(firstDayOfFirstWeek)
            thisDate.setUTCDate(thisDate.getUTCDate() + i * 7 + j)

            let selection: undefined | Selection = undefined

            if (datesEqual(thisDate, dateRange.start)) {
                selection = Selection.START
            } else if (datesEqual(thisDate, dateRange.end)) {
                selection = Selection.END
            } else if (dateRange.start && dateRange.end) {
                const inRange = dateRange && dateLessThan(dateRange.start, thisDate) && dateLessThan(thisDate, dateRange.end)

                if (inRange) {
                    selection = Selection.INRANGE
                }
            }

            let bookingSelection: undefined | Selection

            bookings.forEach(booking => {
                if (datesEqual(thisDate, booking.start)) {
                    if (bookingSelection === undefined) {
                        bookingSelection = Selection.START
                    } else if (bookingSelection === Selection.END) {
                        bookingSelection = Selection.INRANGE
                    }
                } else if (datesEqual(thisDate, booking.end)) {
                    if (bookingSelection === undefined) {
                        bookingSelection = Selection.END
                    } else if (bookingSelection === Selection.START) {
                        bookingSelection = Selection.INRANGE
                    }
                } else {
                    const inRange = dateLessThan(booking.start, thisDate) && dateLessThan(thisDate, booking.end)

                    if (inRange) {
                        bookingSelection = Selection.INRANGE
                    }
                }
            })

            if (lastMonth !== thisDate.getUTCMonth()) {
                lastMonth = thisDate.getUTCMonth()
                if (!dateLessThan(thisDate, stopAtMonth)) {
                    i = 100
                    break
                }

                if (days.length > 0) {
                    ret.push({
                        number: getWeekNumber(mondayDate),
                        days: [...days, ...createNullArray(7 - days.length)]
                    })
                }

                ret.push(MONTHS[thisDate.getUTCMonth()])

                days = createNullArray(days.length)
            }

            days.push({
                date: thisDate,
                selection,
                bookingSelection,
            })
        }


        if (i === 0 && dateLessThan(mondayDate, firstDayOfMonth)) {
            // This will only happen the first week
            ret.splice(0, 1)
        }

        ret.push({
            number: getWeekNumber(mondayDate),
            days
        })
    }


    return ret
}

function dateInBooking(date: Date, bookings: BookingFiltered[], dateIsStart: boolean) {
    for (const booking of bookings) {
        if (dateInInterval(date, booking.start, booking.end, dateIsStart, !dateIsStart)) {
            return true
        }
    }
    return false
}

function bookingCollides(dateRange: DateRange, bookings: BookingFiltered[]) {
    if (!dateRange.start || !dateRange.end) return false

    const startDate = dateRange.start
    const endDate = dateRange.end
    return bookings.some(booking => dateLessThan(booking.start, endDate) && dateLessThan(startDate, booking.end))
}

function preventBookingCollision(dateRange: DateRange, bookings: BookingFiltered[], lastChangeWasStart: boolean) {
    if (!dateRange.start || !dateRange.end) return dateRange

    if (!dateLessThan(dateRange.start, dateRange.end)) {
        return {
            start: lastChangeWasStart ? dateRange.start : undefined,
            end: lastChangeWasStart ? undefined : dateRange.end,
        }
    }

    // lastChangeWasStart => we can change the end date => end downwards

    if (lastChangeWasStart) {
        if (bookingCollides(dateRange, bookings)) {
            const newEnd = new Date(dateRange.end)
            newEnd.setUTCDate(newEnd.getUTCDate() - 1)
            return preventBookingCollision({
                start: dateRange.start,
                end: newEnd
            }, bookings, lastChangeWasStart)
        }
        return dateRange
    }

    if (bookingCollides(dateRange, bookings)) {
        const newStart = new Date(dateRange.start)
        newStart.setUTCDate(newStart.getUTCDate() + 1)
        return preventBookingCollision({
            start: newStart,
            end: dateRange.end
        }, bookings, lastChangeWasStart)
    }

    return dateRange
}

export default function CabinCalendar({
    startDate,
    bookingUntil,
    intervalChangeCallback,
    defaultDateRange,
    bookings = [],
}: {
    startDate: Date,
    bookingUntil: Date,
    intervalChangeCallback?: (dateRange: DateRange) => void,
    defaultDateRange?: DateRange,
    bookings?: BookingFiltered[],
}) {
    const [dateRange, setDateRange] = useState<DateRange>(defaultDateRange ?? {})
    const [lastChangeWasStart, setLastChangeWasStart] = useState(false)
    // Asked for at each press too, since midnight may have passed since the calendar was rendered.
    const blockedNow = () => [...bookings, ...daysNotOffered(startDate, bookingUntil)]
    const weeks = generateCalendarData(startDate, bookingUntil, dateRange, blockedNow())

    function callback(day: Day) {
        if (datesEqual(day.date, dateRange.start) || datesEqual(day.date, dateRange.end)) return

        const blocked = blockedNow()

        let newDateRange: DateRange = {}
        let shouldChangeStart = !lastChangeWasStart
        if (dateRange.start && day.date < dateRange.start) shouldChangeStart = true
        if (dateRange.end && day.date > dateRange.end) shouldChangeStart = false

        if (dateInBooking(day.date, blocked, shouldChangeStart)) return

        if (shouldChangeStart) {
            newDateRange = {
                start: day.date,
                end: dateRange.end
            }
        } else {
            newDateRange = {
                start: dateRange.start,
                end: day.date,
            }
        }

        newDateRange = preventBookingCollision(newDateRange, blocked, shouldChangeStart)

        setDateRange(newDateRange)
        if (intervalChangeCallback) intervalChangeCallback(newDateRange)
        setLastChangeWasStart(shouldChangeStart)
    }

    return <div
        className="
            w-full max-w-[30rem] max-h-[30rem] overflow-y-auto mt-[1rem] px-[5px] border-2 border-base-300 rounded-round
        "
    >
        <div className={`
            ${weekClassName}
            bg-base-100 sticky top-0 z-2 py-[0.2rem]
        `}>
            <div className="w-[2.5rem]">Uke</div>
            <div className="grid grid-cols-7 flex-1 text-center">
                {WEEKDAYS.map(day => <div key={day}>{day}</div>)}
            </div>
        </div>

        {weeks.map((week, index) => {
            if (typeof week === 'string') {
                return <MonthHeader key={index}>{week}</MonthHeader>
            }
            return <CalendarWeek week={week} key={index} callback={callback} />
        })}
    </div>
}

function MonthHeader({
    children
}: {
    children: ReactNode
}) {
    return <h2 className="relative z-1 text-center">{children}</h2>
}

function CalendarWeek({
    week,
    callback
}: {
    week: Week,
    callback: (day: Day) => void
}) {
    return <div className={weekClassName} >
        <div className="w-[2.5rem]">{week.number}</div>
        <div className="grid grid-cols-7 flex-1 text-center">
            {week.days.map((day, weekdayIndex) => {
                if (day) return <CalendarDay day={day} key={weekdayIndex} callback={callback} />
                return <div key={weekdayIndex} className={dayClassName}></div>
            })}
        </div>
    </div>
}

function CalendarDay({
    day,
    callback
}: {
    day: Day,
    callback: (sourceDay: Day) => void
}) {
    return <div className={`
        ${dayClassName}
        hover:bg-base-300
    `}>
        <div
            className={`
                absolute size-full z-1
                ${day.selection !== undefined ? selectionClassNames[day.selection] : ''}
            `}
            onMouseDown={() => callback(day)}
        >
            <div className="relative p-[4px] text-[1.3rem]">{day.date.getUTCDate()}</div>
        </div>
        <div className={`
            absolute size-full z-0 bg-success
            ${day.bookingSelection === undefined ? '' : bookingSelectionClassNames[day.bookingSelection]}
        `}>
            <div className="w-1/2 h-full float-left" />
            <div className="w-1/2 h-full float-right" />
        </div>
    </div>
}

/** The days before today and those after the release, as bookings of the cabin, so none of them is chosen. */
function daysNotOffered(from: Date, until: Date): BookingFiltered[] {
    const startDate = osloDay(from)
    const endDate = osloDay(until)
    const today = osloDay(new Date())
    return [
        {
            type: 'CABIN',
            start: endDate,
            end: new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth() + 1, endDate.getUTCDate())),
        },
        {
            type: 'CABIN',
            // The day before the first one shown, since a day a booking starts on is blocked by half.
            start: new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 0)),
            end: dateLessThan(today, startDate) ? startDate : today,
        },
    ]
}
