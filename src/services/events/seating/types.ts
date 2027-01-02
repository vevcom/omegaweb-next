import type { NEARNESSES } from './constants'

/** The seating of an event as those administrating it work on it. */
export type SeatingBoard = {
    wishesEnd: Date | null,
    publishedAt: Date | null,
    /** The seats of each table, empty until a plan has been saved. */
    seats: number[],
    guests: SeatingGuest[],
    wishes: SeatingWishes,
    plan: SeatingPlan,
    /** The guests kept in their seat when a new draft is made. */
    locked: number[],
    /** The id of the newest table, so a save from a board someone else has since saved is refused. */
    version: number,
}

/** The seating of an event as one of its guests sees it. */
export type OwnSeating = {
    wishesEnd: Date | null,
    /** Who can be wished for, the guest left out. */
    options: { id: number, name: string }[],
    wishes: number[],
    published: boolean,
    /** Null until the plan is published, or when the guest has no seat. Each seat holds a name, or null when empty. */
    table: { number: number, seats: (string | null)[], ownSeat: number } | null,
}

export type SeatingGuest = { id: number, name: string, committees: string[] }

/** The guests each guest wants to sit with, most wanted first. */
export type SeatingWishes = Record<number, number[]>

/** Each table is its seats in order, null where a seat is empty. */
export type SeatingPlan = { tables: (number | null)[][], unseated: number[] }

export type SeatPlace = { table: number, seat: number }

export type Nearness = typeof NEARNESSES[number]

export type SeatingPoints = {
    /** For each wish a guest gets, the nearest first. */
    wishes: number[],
    mutual: number,
    /** The share of a wish's points, in percent, by how near the two sit. */
    nearness: Record<Nearness, number>,
    /** Taken off for each table beyond the first that a committee sits at. */
    committeeSplit: number,
    /** Taken off per table for its empty seats, squared, so empty seats spread out. */
    emptySeat: number,
}
