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
    const existing = new Set(existingIds)
    const isReordering = orderedIds.length === existing.size
        && new Set(orderedIds).size === orderedIds.length
        && orderedIds.every(id => existing.has(id))
    if (!isReordering) {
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

type PlacedItem = { id: number, order: number }
