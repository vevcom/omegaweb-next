import { lockerReservationDataFieldSchemas, lockerReservationParamsFieldSchemas } from './schemas'
import { Require } from '@/auth/authorizer/Require'
import { defineContract, defineSubContract } from '@/services/serviceContract'

/**
 * A reservation made on behalf of a group takes an active membership of that group. One made on
 * behalf of no group (`groupId` null) is the user's own.
 */
const memberOfReservingGroup = Require.custom<{ groupId: number | null }>(
    ({ session, groupId }) => groupId === null || session.memberships.some(
        membership => membership.groupId === groupId && membership.active
    ),
    { errorMessage: 'Du må høre til gruppen du reserverer for.' }
)

/**
 * Users reserve lockers for themselves only, and only they change their reservations afterwards.
 */
const reservationOfUser = Require.permission('LOCKER_USE').userId().allOf(memberOfReservingGroup)

const reservation = lockerReservationDataFieldSchemas.pick({
    groupId: true,
    endDate: true,
    indefiniteDate: true,
})

const reservationId = lockerReservationParamsFieldSchemas.pick({
    id: true,
})

export const lockerReservationContract = defineContract('lockerReservations', {
    create: {
        params: lockerReservationParamsFieldSchemas.pick({
            lockerId: true,
            userId: true,
        }),
        data: reservation,
        authorizer: reservationOfUser,
    },
    read: {
        params: reservationId,
        authorizer: Require.permission('LOCKER_USE'),
    },
    update: {
        params: reservationId,
        data: reservation,
        authorizer: reservationOfUser,
    },
    deactivate: {
        params: reservationId,
        authorizer: Require.permission('LOCKER_ADMIN').or().permission('LOCKER_USE').userId(),
    },
})

export const lockerReservationInternalContract = defineSubContract('lockerReservationsInternal', {
    deactivateExpiredReservations: { params: lockerReservationParamsFieldSchemas.pick({ lockerId: true }).partial() },
    forgetUser: { params: lockerReservationParamsFieldSchemas.pick({ userId: true }) },
})
