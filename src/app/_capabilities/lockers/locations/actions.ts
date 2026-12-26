'use server'
import { lockerLocationOperations } from '@/services/lockers/locations/operations'
import { makeAction } from '@/lib/capabilities/makeAction'

export const createLockerLocationAction = makeAction(lockerLocationOperations.create)
export const updateLockerLocationAction = makeAction(lockerLocationOperations.update)
export const destroyLockerLocationAction = makeAction(lockerLocationOperations.destroy)
