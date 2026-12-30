/** The day of a date in UTC, as Prisma 8 takes a day that is written. */
export function dayOf(date: Date) {
    return date.toISOString().slice(0, 10)
}
