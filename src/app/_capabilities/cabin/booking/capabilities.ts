import {
    connectCabinToLedgerAccountAction,
    createBedBookingNoUserAction,
    createBedBookingUserAttachedAction,
    createCabinBookingNoUserAction,
    createCabinBookingPaymentAction,
    createCabinBookingUserAttachedAction,
    readCabinBookingPaymentDeadlineAction,
    releaseCabinBookingReservationAction,
    updateSpecialCmsParagraphCabinContractAction,
} from './actions'
import { cabinBookingContract } from '@/services/cabin/booking/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinBookingCapabilities = defineCapabilities(cabinBookingContract, {
    createCabinBookingUserAttached: createCabinBookingUserAttachedAction,
    createBedBookingUserAttached: createBedBookingUserAttachedAction,
    createCabinBookingNoUser: createCabinBookingNoUserAction,
    createBedBookingNoUser: createBedBookingNoUserAction,
    connectToLedgerAccount: connectCabinToLedgerAccountAction,
    createPayment: createCabinBookingPaymentAction,
    readPaymentDeadline: readCabinBookingPaymentDeadlineAction,
    releaseReservation: releaseCabinBookingReservationAction,
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphCabinContractAction },
})
