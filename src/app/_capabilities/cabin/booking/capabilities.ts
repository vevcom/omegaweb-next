import { cabinBookingContract } from '@/services/cabin/booking/contract'
import { updateSpecialCmsParagraphCabinContractAction } from '@/services/cabin/booking/actions'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinBookingCapabilities = defineCapabilities(cabinBookingContract, {
    cmsParagraphs: { updateContent: updateSpecialCmsParagraphCabinContractAction },
})
