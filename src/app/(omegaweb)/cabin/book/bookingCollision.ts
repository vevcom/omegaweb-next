import { dateInInterval, dateLessThan } from '@/lib/dates/comparison'
import type { DateRange } from './CabinCalendar'
import type { BookingFiltered } from '@/services/cabin/booking/types'

/** Whether what is chosen, a whole stay or one end of it alone, is on days of a booking. */
export function daysAreTaken(dateRange: DateRange, bookings: BookingFiltered[]) {
    const { start, end } = dateRange
    return bookingCollides(dateRange, bookings)
        || (start !== undefined && dateInBooking(start, bookings, true))
        || (end !== undefined && dateInBooking(end, bookings, false))
}

export function dateInBooking(date: Date, bookings: BookingFiltered[], dateIsStart: boolean) {
    for (const booking of bookings) {
        if (dateInInterval(date, booking.start, booking.end, dateIsStart, !dateIsStart)) {
            return true
        }
    }
    return false
}

export function bookingCollides(dateRange: DateRange, bookings: BookingFiltered[]) {
    if (!dateRange.start || !dateRange.end) return false

    const startDate = dateRange.start
    const endDate = dateRange.end
    return bookings.some(booking => dateLessThan(booking.start, endDate) && dateLessThan(startDate, booking.end))
}
