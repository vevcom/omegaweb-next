'use server'
import { lockerReservationOperations } from '@/services/lockers/reservations/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createLockerReservationAction = makeAction(lockerReservationOperations.create)
export const updateLockerReservationAction = makeAction(lockerReservationOperations.update)
export const deactivateLockerReservationAction = makeAction(lockerReservationOperations.deactivate)
