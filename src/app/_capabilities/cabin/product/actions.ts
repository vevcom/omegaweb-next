'use server'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createCabinProductAction = makeAction(cabinProductOperations.create)
export const updateCabinProductAction = makeAction(cabinProductOperations.update)
export const createCabinProductPriceAction = makeAction(cabinProductOperations.createPrice)
export const updateCabinProductPriceAction = makeAction(cabinProductOperations.updatePrice)
export const destroyCabinProductPriceAction = makeAction(cabinProductOperations.destroyPrice)
