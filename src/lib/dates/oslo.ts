import { DateTime } from 'luxon'

/**
 * @returns `date`'s wall-clock fields (day, month, hour, ...) in Europe/Oslo, regardless of host timezone.
 */
export function osloDateTime(date: Date): DateTime {
    return DateTime.fromJSDate(date).setZone('Europe/Oslo')
}

/**
 * @returns the day it is in Europe/Oslo at `date`, as midnight UTC, which is how a date without a time is kept.
 */
export function osloDay(date: Date): Date {
    const { year, month, day } = osloDateTime(date)
    return new Date(Date.UTC(year, month - 1, day))
}
