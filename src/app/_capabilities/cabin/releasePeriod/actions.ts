'use server'
import { cabinReleasePeriodOperations } from '@/services/cabin/releasePeriod/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createReleasePeriodAction = makeAction(cabinReleasePeriodOperations.create)
export const destroyReleasePeriodAction = makeAction(cabinReleasePeriodOperations.destroy)
export const updateReleasePeriodAction = makeAction(cabinReleasePeriodOperations.update)
