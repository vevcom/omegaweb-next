import {
    createLockerReservationAction,
    deactivateLockerReservationAction,
    updateLockerReservationAction,
} from './actions'
import { lockerReservationContract } from '@/services/lockers/reservations/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const lockerReservationCapabilities = defineCapabilities(lockerReservationContract, {
    create: createLockerReservationAction,
    update: updateLockerReservationAction,
    deactivate: deactivateLockerReservationAction,
})
