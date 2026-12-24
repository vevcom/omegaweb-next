'use server'
import { cabinPricePeriodOperations } from '@/services/cabin/pricePeriod/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createPricePeriodAction = makeAction(cabinPricePeriodOperations.create)
export const destroyPricePeriodAction = makeAction(cabinPricePeriodOperations.destroy)
export const updatePricePeriodAction = makeAction(cabinPricePeriodOperations.update)
