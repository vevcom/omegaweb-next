'use server'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createCabinBookingUserAttachedAction = makeAction(cabinBookingOperations.createCabinBookingUserAttached)
export const createBedBookingUserAttachedAction = makeAction(cabinBookingOperations.createBedBookingUserAttached)
export const createCabinBookingNoUserAction = makeAction(cabinBookingOperations.createCabinBookingNoUser)
export const createBedBookingNoUserAction = makeAction(cabinBookingOperations.createBedBookingNoUser)
export const createCabinBookingPaymentAction = makeAction(cabinBookingOperations.createPayment)

export const updateSpecialCmsParagraphCabinContractAction = makeAction(cabinBookingOperations.contract.updateContent)
export const readCabinBookingPaymentDeadlineAction = makeAction(cabinBookingOperations.readPaymentDeadline)
export const releaseCabinBookingReservationAction = makeAction(cabinBookingOperations.releaseReservation)
export const connectCabinToLedgerAccountAction = makeAction(cabinBookingOperations.connectToLedgerAccount)
