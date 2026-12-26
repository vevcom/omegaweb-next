import { createLockerAction, destroyLockerAction, readLockerPageAction, updateLockerAction } from './actions'
import { lockerContract } from '@/services/lockers/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const lockerCapabilities = defineCapabilities(lockerContract, {
    create: createLockerAction,
    readPage: readLockerPageAction,
    update: updateLockerAction,
    destroy: destroyLockerAction,
})
