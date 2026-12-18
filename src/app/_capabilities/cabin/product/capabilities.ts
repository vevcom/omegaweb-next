import { createCabinProductAction, createCabinProductPriceAction } from './actions'
import { cabinProductContract } from '@/services/cabin/product/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinProductCapabilities = defineCapabilities(cabinProductContract, {
    create: createCabinProductAction,
    createPrice: createCabinProductPriceAction,
})
