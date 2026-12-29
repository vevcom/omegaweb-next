import { ServiceError } from '@/services/error'
import type { Awaitable } from '@/lib/awaitable'

/**
 * Gives every id its index in `orderedIds` as position, through `setPosition`. Refuses a list unless
 * it holds every existing id exactly once, since a list read before an item was added or removed is
 * stale and applying it would leave items unplaced.
 */
export async function applyReordering(
    orderedIds: number[],
    existingIds: number[],
    setPosition: (id: number, position: number) => Awaitable<unknown>,
): Promise<void> {
    if (!namesEachOnce(orderedIds, existingIds)) {
        throw new ServiceError(
            'BAD PARAMETERS',
            'Listen er endret siden den ble lastet inn. Last inn siden på nytt og prøv igjen.'
        )
    }

    await Promise.all(orderedIds.map((id, position) => setPosition(id, position)))
}

/** As {@link applyReordering}, with positions from one, where no two items may hold the same position. */
export async function applyUniqueReordering(
    orderedIds: number[],
    existingIds: number[],
    setPosition: (id: number, position: number) => Awaitable<unknown>,
): Promise<void> {
    // By way of the negatives, since no item can take a position another still holds.
    await applyReordering(orderedIds, existingIds, (id, index) => setPosition(id, -(index + 1)))
    await Promise.all(orderedIds.map((id, index) => setPosition(id, index + 1)))
}

/** Has two items trade positions, through `setPosition`, where no two items may hold the same position. */
export async function swapPositions(
    one: PlacedItem,
    other: PlacedItem,
    setPosition: (id: number, position: number) => Awaitable<unknown>,
): Promise<void> {
    // By way of -1, since neither can take a position the other still holds.
    await setPosition(one.id, -1)
    await setPosition(other.id, one.order)
    await setPosition(one.id, other.order)
}

/**
 * The rows whose place changes when they are put in the order given, each with its new one, or null when the order
 * does not name each of them once.
 */
export function placesChanged(orderedIds: number[], rows: PlacedItem[]): PlacedItem[] | null {
    if (!namesEachOnce(orderedIds, rows.map(row => row.id))) return null
    const orderOf = new Map(rows.map(row => [row.id, row.order]))
    return orderedIds.map((id, order) => ({ id, order })).filter(({ id, order }) => orderOf.get(id) !== order)
}

function namesEachOnce(orderedIds: number[], existingIds: number[]) {
    const existing = new Set(existingIds)
    return orderedIds.length === existing.size
        && new Set(orderedIds).size === orderedIds.length
        && orderedIds.every(id => existing.has(id))
}

type PlacedItem = { id: number, order: number }
