import { cabinBookingContract } from '@/services/cabin/booking/contract'
import {
    connectCabinToLedgerAccountAction,
    createBedBookingNoUserAction,
    createBedBookingUserAttachedAction,
    createCabinBookingNoUserAction,
    createCabinBookingPaymentAction,
    createCabinBookingUserAttachedAction,
    releaseCabinBookingReservationAction,
    updateSpecialCmsParagraphCabinContractAction,
} from '@/services/cabin/booking/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinBookingCapabilities = defineCapabilities(cabinBookingContract, {
    createCabinBookingUserAttached: createCabinBookingUserAttachedAction,
    createBedBookingUserAttached: createBedBookingUserAttachedAction,
    createCabinBookingNoUser: createCabinBookingNoUserAction,
    createBedBookingNoUser: createBedBookingNoUserAction,
    connectToLedgerAccount: connectCabinToLedgerAccountAction,
    createPayment: createCabinBookingPaymentAction,
    releaseReservation: releaseCabinBookingReservationAction,
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphCabinContractAction },
})
