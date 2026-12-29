import { clearStoredReservation, readStoredReservation } from './storedReservation'
import { readCabinBookingPaymentDeadlineAction } from '@/capabilities/cabin/booking/actions'
import { createActionError } from '@/services/actionError'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { CabinBookingReservation } from './BookAndPay'
import type { DateRange } from './CabinCalendar'
import type { BookingFiltered } from '@/services/cabin/booking/types'
import type { BookingType } from '@/prisma-generated-pn-types'
import type { ActionReturn } from '@/services/actionTypes'

/**
 * The reservations the booking page holds: the stored one that waits for payment, if any, and those made since the
 * page was opened, each reused by a press that sends the same.
 */
export function useHeldReservations(storageKey: string | null, cabinAvailability: BookingFiltered[]) {
    // checked stays false until the effect below runs, so we don't briefly flash the booking
    // form before knowing (from sessionStorage, unavailable during SSR) whether a pending
    // reservation should be resumed instead.
    const [reservationState, setReservationState] = useState<{
        checked: boolean,
        reservation: CabinBookingReservation | null,
    }>({ checked: false, reservation: null })

    // The booking `reserveOnce` below made last and those asked for since, so a retried payment
    // submission (e.g. after a declined card) reuses it instead of creating a second, competing
    // booking. Keyed by a snapshot of the inputs it was created from, so changing
    // dates/products/etc. before retrying invalidates it rather than paying for the old,
    // no-longer-displayed booking.
    // A ref, held from before the server answers, since a press in a pop-up opened again may
    // come before that answer, or go on after it as the render it was made in left it.
    const held = useRef<HeldReservation[]>([])
    const [reservedStay, setReservedStay] = useState<ReservedStay | null>(null)

    // One reserved since the page was opened is paid for in the pop-up it was reserved in, which showing it as
    // waiting would take away.
    const showWaiting = useEffectEvent((waiting: CabinBookingReservation | null) => {
        setReservationState({ checked: true, reservation: held.current.length > 0 ? null : waiting })
        // One that waits no longer may be paid for in a pop-up still open, so its time must be out too.
        if (!waiting && reservedStay && hasRunOut(reservedStay)) setReservedStay(null)
    })

    useEffect(() => {
        if (!storageKey) return undefined
        let current = true
        void readWaitingReservation(storageKey, held.current).then(waiting => {
            if (current) showWaiting(waiting)
        })
        return () => {
            current = false
        }
        // The bookings are given anew at each refresh, such as the one after a payment.
    }, [storageKey, cabinAvailability])

    return { ...reservationState, reservedStay, reserveOnce, letGoOf, showNoneWaiting }

    /**
     * Gives the reservation an earlier press of the same inputs made or is making, while its time is not out, and
     * reserves only when there is none.
     */
    async function reserveOnce(
        inputsKey: string,
        stay: Stay,
        reserve: () => HeldReservation['answer'],
    ): Promise<ActionReturn<CabinBookingReservation>> {
        const earlier = held.current.find(other => other.inputsKey === inputsKey && !hasRunOut(other))
        if (earlier) {
            const answer = await earlier.answer
            setStayReservedBy(earlier, stay)
            return answer
        }

        const before = held.current
        const asked: HeldReservation = { inputsKey, answer: reserve(), reservation: null }
        held.current = [...before, asked]

        const answer = await asked.answer
        if (answer.success) asked.reservation = answer.data
        // Those before it may still be paid for, so the same pressed again is to be known as theirs.
        const letGo = answer.success ? before.filter(hasRunOut) : [asked]
        held.current = held.current.filter(other => !letGo.includes(other))
        setStayReservedBy(asked, stay)
        return answer
    }

    /** The days as they are at the press, which are another object when the same ones were chosen anew. */
    function setStayReservedBy(press: HeldReservation, stay: Stay) {
        if (press.reservation && held.current.includes(press)) {
            setReservedStay({ reservation: press.reservation, ...stay })
        }
    }

    /** Lets go of the booking's reservation, and gives what the presses still held for other bookings sent. */
    function letGoOf(bookingId: number) {
        held.current = held.current.filter(other => other.reservation?.bookingId !== bookingId)
        return held.current.map(other => other.inputsKey)
    }

    function showNoneWaiting() {
        setReservationState({ checked: true, reservation: null })
    }
}

/**
 * The stored reservation while it waits for payment, which the server decides, since it may have been paid for or
 * given up elsewhere. When the server gives no answer, it waits until the time it was stored with, and one the page
 * holds itself waits on, since it may be in the middle of its payment.
 */
async function readWaitingReservation(
    storageKey: string,
    held: HeldReservation[],
): Promise<CabinBookingReservation | null> {
    const stored = readStoredReservation(storageKey)
    if (!stored) return null

    const { bookingId, secret } = stored
    // Called as the action alone, since its authorizer's data, the booking's secret, is what was stored.
    const deadline = await readCabinBookingPaymentDeadlineAction({ params: { bookingId, secret } })
        .catch(() => createActionError('UNKNOWN ERROR'))
    // It may have been given up while the server was asked.
    if (readStoredReservation(storageKey)?.bookingId !== bookingId) return null
    if (deadline.success && deadline.data) return { ...stored, expiresAt: deadline.data }
    const isHeld = held.some(({ reservation }) => reservation?.bookingId === bookingId)
    if (!deadline.success && (isHeld || stored.expiresAt.getTime() > Date.now())) return stored

    clearStoredReservation(storageKey, bookingId)
    return null
}

function hasRunOut({ reservation }: Pick<HeldReservation, 'reservation'>) {
    return reservation !== null && reservation.expiresAt.getTime() <= Date.now()
}

type HeldReservation = {
    inputsKey: string,
    answer: Promise<ActionReturn<CabinBookingReservation>>,
    /** Null until the server has answered. */
    reservation: CabinBookingReservation | null,
}

type Stay = { bookingType: BookingType, dateRange: DateRange }

type ReservedStay = Stay & { reservation: CabinBookingReservation }
