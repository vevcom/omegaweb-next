import {
    createCabinProductAction,
    createCabinProductPriceAction,
    destroyCabinProductPriceAction,
    updateCabinProductAction,
    updateCabinProductPriceAction,
} from './actions'
import { cabinProductContract } from '@/services/cabin/product/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const cabinProductCapabilities = defineCapabilities(cabinProductContract, {
    create: createCabinProductAction,
    update: updateCabinProductAction,
    createPrice: createCabinProductPriceAction,
    updatePrice: updateCabinProductPriceAction,
    destroyPrice: destroyCabinProductPriceAction,
})
