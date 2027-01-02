import { z } from 'zod'
import type { CabinBookingReservation } from './BookAndPay'

const storedReservationSchema = z.object({
    bookingId: z.number(),
    secret: z.string(),
    totalPrice: z.number(),
    expiresAt: z.string().transform(time => new Date(time)),
})

/**
 * Where a reservation is kept across page refreshes (e.g. mid-Stripe-confirmation), including for
 * guest bookings which have no session to resume from. Never stores anything but this booking's
 * own id/secret/price - the secret is what proves ownership without a login. It is kept in
 * sessionStorage, which ends with the tab, under a key per user, so neither a later visitor of the
 * same browser nor another user logging in in the same tab gets the reservation or its secret.
 */
export function reservationStorageKey(userId: number | null) {
    return `cabinBookingReservation:${userId ?? 'guest'}`
}

/** What is stored and is no reservation is removed, as one that no longer waits is. */
export function readStoredReservation(storageKey: string): CabinBookingReservation | null {
    try {
        const raw = window.sessionStorage.getItem(storageKey)
        if (!raw) return null

        const stored = storedReservationSchema.safeParse(JSON.parse(raw))
        if (stored.success) return stored.data

        window.sessionStorage.removeItem(storageKey)
        return null
    } catch {
        return null
    }
}

export function storeReservation(storageKey: string, reservation: CabinBookingReservation) {
    try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(reservation))
    } catch {
        // Best-effort: if storage is unavailable the payment can still complete now, it just
        // won't be resumable after a refresh.
    }
}

/** Leaves another booking's reservation, which may have been stored since. */
export function clearStoredReservation(storageKey: string, bookingId: number) {
    if (readStoredReservation(storageKey)?.bookingId !== bookingId) return
    try {
        window.sessionStorage.removeItem(storageKey)
    } catch {
        // Ignore.
    }
}
