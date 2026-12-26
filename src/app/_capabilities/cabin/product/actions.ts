'use server'
import { cabinProductOperations } from '@/services/cabin/product/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createCabinProductAction = makeAction(cabinProductOperations.create)
export const createCabinProductPriceAction = makeAction(cabinProductOperations.createPrice)
