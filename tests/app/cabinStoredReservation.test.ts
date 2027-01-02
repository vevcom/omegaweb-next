import {
    clearStoredReservation,
    readStoredReservation,
    reservationStorageKey,
    storeReservation,
} from '@/app/(omegaweb)/cabin/book/storedReservation'
import { afterEach, beforeEach, describe, expect, test } from '@jest/globals'

const key = reservationStorageKey(7)
const reservation = {
    bookingId: 12,
    secret: 'a secret',
    totalPrice: 200_00,
    expiresAt: new Date('2026-03-10T00:10:00.000Z'),
}
/** As every release that kept reservations here has stored one. */
const storedBefore = '{"bookingId":12,"secret":"a secret","totalPrice":20000,"expiresAt":"2026-03-10T00:10:00.000Z"}'

let stored: Map<string, string>

beforeEach(() => {
    stored = new Map()
    giveWindow({
        getItem: name => stored.get(name) ?? null,
        setItem: (name, value) => { stored.set(name, value) },
        removeItem: name => { stored.delete(name) },
    })
})

afterEach(() => {
    Reflect.deleteProperty(globalThis, 'window')
})

describe('the reservation stored in the browser', () => {
    test('by the release before is read, under the key of its user or of a guest', () => {
        stored.set('cabinBookingReservation:7', storedBefore)
        expect(readStoredReservation(reservationStorageKey(7))).toEqual(reservation)
        expect(readStoredReservation(reservationStorageKey(null))).toBeNull()

        stored.set('cabinBookingReservation:guest', storedBefore)
        expect(readStoredReservation(reservationStorageKey(null))).toEqual(reservation)
    })

    test('is stored as the release before reads it', () => {
        storeReservation(key, reservation)

        expect(Array.from(stored)).toEqual([['cabinBookingReservation:7', storedBefore]])
    })

    test('is read also when its time is out, which the server decides', () => {
        stored.set(key, storedBefore.replace('2026', '2020'))

        expect(readStoredReservation(key)?.bookingId).toBe(12)
        expect(stored.size).toBe(1)
    })

    test('is none when nothing is stored, or what is stored is cut off, which is left there', () => {
        expect(readStoredReservation(key)).toBeNull()

        stored.set(key, storedBefore.slice(0, 30))
        expect(readStoredReservation(key)).toBeNull()
        expect(stored.size).toBe(1)
    })

    test.each([
        ['has no secret', '{"bookingId":12,"totalPrice":20000,"expiresAt":"2026-03-10T00:10:00.000Z"}'],
        ['is of another kind', '"a reservation"'],
    ])('is none when what is stored %s, which is removed', (_, value) => {
        stored.set(key, value)

        expect(readStoredReservation(key)).toBeNull()
        expect(stored.size).toBe(0)
    })

    test('is cleared for its own booking alone', () => {
        stored.set(key, storedBefore)

        clearStoredReservation(key, 13)
        expect(stored.size).toBe(1)
        clearStoredReservation(key, 12)
        expect(stored.size).toBe(0)
    })

    test('is none, and stops nothing, in a browser that refuses its storage', () => {
        const refuse = () => { throw new Error('The storage is refused.') }
        giveWindow({ getItem: refuse, setItem: refuse, removeItem: refuse })

        storeReservation(key, reservation)
        clearStoredReservation(key, 12)
        expect(readStoredReservation(key)).toBeNull()
    })
})

function giveWindow(sessionStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
    Object.assign(globalThis, { window: { sessionStorage } })
}
