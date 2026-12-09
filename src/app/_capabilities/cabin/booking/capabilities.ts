import { cabinBookingContract } from '@/services/cabin/booking/contract'
import {
    connectCabinToLedgerAccountAction,
    updateSpecialCmsParagraphCabinContractAction,
} from '@/services/cabin/booking/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinBookingCapabilities = defineCapabilities(cabinBookingContract, {
    connectToLedgerAccount: connectCabinToLedgerAccountAction,
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphCabinContractAction },
})
