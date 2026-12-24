'use server'
import { dotFreezePeriodOperations } from '@/services/dots/freezePeriods/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createDotFreezePeriodAction = makeAction(dotFreezePeriodOperations.create)
export const updateDotFreezePeriodAction = makeAction(dotFreezePeriodOperations.update)
export const destroyDotFreezePeriodAction = makeAction(dotFreezePeriodOperations.destroy)
