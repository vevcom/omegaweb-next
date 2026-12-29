import '@ow-server-only'
import { lockerReservationContract, lockerReservationInternalContract } from './contract'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation, defineSubOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { optionalFilters, or } from '@prisma/orm-postgres/orm-client'

/**
 * Reservations are deactivated, never deleted, once their end date has passed - which frees the
 * locker for a new one. That happens whenever lockers are read or reserved rather than on a
 * schedule, so an expired reservation can still be active until then.
 *
 * @param lockerId - The locker whose reservation to check. Every locker's when left out.
 */
const deactivateExpiredReservations = defineSubOperation(lockerReservationInternalContract.deactivateExpiredReservations, {
    read: false,
    operation: async ({ prisma, params }) => {
        await prisma8Of(prisma).orm.public.LockerReservation
            .where({ active: true })
            .where(({ endDate }) => endDate.lt(new Date()))
            .with(optionalFilters({ lockerId: params.lockerId }))
            .updateAndCount({ active: false })
    },
})

export const lockerReservationOperations = {
    /**
     * Creates a new locker reservation for a given user and locker. A locker holds one active
     * reservation at a time, so one whose reservation is still running is refused.
     *
     * @param userId The user to create the reservation for.
     * @param lockerId The locker to reserve.
     *
     * @returns The newly created reservation object.
     */
    create: defineOperation(lockerReservationContract.create, {
        read: false,
        authorizerData: ({ params, data }) => ({
            userId: params.userId,
            groupId: data.groupId,
        }),
        operation: async ({ prisma, data, params }) => {
            await deactivateExpiredReservations.internalCall({ prisma, params: { lockerId: params.lockerId } })

            const { LockerReservation } = prisma8Of(prisma).orm.public
            const activeReservation = await LockerReservation
                .where({ lockerId: params.lockerId, active: true })
                .select('id')
                .first()
            // Two reservations racing past this check are still stopped by the database, which holds
            // one active reservation per locker.
            if (activeReservation) {
                throw new ServiceError('DUPLICATE', 'Skapet er allerede reservert.')
            }

            return await LockerReservation.create({
                groupId: data.groupId,
                endDate: data.indefiniteDate ? null : data.endDate,
                userId: params.userId,
                lockerId: params.lockerId,
            })
        },
    }),

    /**
     * Reads a locker reservation.
     *
     * @param id The ID of the reservation to read.
     *
     * @returns The reservation object.
     */
    read: defineOperation(lockerReservationContract.read, {
        read: true,
        operation: async ({ prisma, params: { id } }) =>
            await prisma8Of(prisma).orm.public.LockerReservation.whereUnique({ id }).firstOrThrow()
    }),

    /**
     * Updates an existing locker reservation. One that has ended is refused: it no longer holds the
     * locker, and changing it would not give it back.
     *
     * @param id The ID of the reservation to update.
     * @param data The new data to update the reservation with.
     *
     * @returns The updated reservation object.
     */
    update: defineOperation(lockerReservationContract.update, {
        read: false,
        authorizerData: async ({ prisma, params, data }) => ({
            userId: await holderOf(prisma, params.id),
            groupId: data.groupId,
        }),
        operation: async ({ prisma, data, params: { id } }) => {
            const reservation = await prisma8Of(prisma).orm.public.LockerReservation
                .where({ id, active: true })
                .updateAll({
                    groupId: data.groupId,
                    endDate: data.indefiniteDate ? null : data.endDate,
                })
                .first()
            if (!reservation) {
                throw new ServiceError('BAD PARAMETERS', 'Reservasjonen er avsluttet, og kan ikke endres.')
            }
            return reservation
        },
    }),

    /**
     * Ends a reservation now, which frees the locker for a new one. The reservation is kept, as
     * expired ones are; its end date becomes now unless it was already set to end earlier.
     *
     * @param id The ID of the reservation to end.
     */
    deactivate: defineOperation(lockerReservationContract.deactivate, {
        read: false,
        authorizerData: async ({ prisma, params }) => ({ userId: await holderOf(prisma, params.id) }),
        operation: async ({ prisma, params: { id } }) => {
            const now = new Date()
            const reservation = prisma8Of(prisma).orm.public.LockerReservation.where({ id, active: true })
            const endedEarly = await reservation
                .where(({ endDate }) => or(endDate.isNull(), endDate.gt(now)))
                .updateAndCount({ active: false, endDate: now })
            if (endedEarly === 0) await reservation.updateAndCount({ active: false })
        },
    }),

    internal: { deactivateExpiredReservations },
} as const

async function holderOf(prisma: PrismaPossibleTransaction<false>, reservationId: number) {
    const { userId } = await prisma8Of(prisma).orm.public.LockerReservation
        .whereUnique({ id: reservationId })
        .select('userId')
        .firstOrThrow()
    return userId
}
