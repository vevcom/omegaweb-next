import '@ow-server-only'
import { lockerContract } from './contract'
import { lockerReservationOperations } from './reservations/operations'
import { linked } from '@/prisma/linked'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation, type PrismaPossibleTransaction } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { withNameRelations } from '@/services/groups/withNameRelations'

export const lockerOperations = {
    /**
     * Creates a new locker.
     *
     * @param data - The locker data.
     *
     * @returns The newly created locker object.
     */
    create: defineOperation(lockerContract.create, {
        read: false,
        operation: async ({ prisma, data }) => await prisma8Of(prisma).orm.public.Locker.create(data)
    }),

    /**
     * Reads a locker. Expired locker reservations are deactivated when reading.
     *
     * @param id - The id of the locker.
     *
     * @returns The locker object.
     */
    read: defineOperation(lockerContract.read, {
        read: false,
        operation: async ({ prisma, params: { id } }) => {
            await lockerReservationOperations.internal.deactivateExpiredReservations.internalCall({
                prisma,
                params: { lockerId: id },
            })

            return linked('Locker', await lockersWithReservation(prisma).whereUnique({ id }).firstOrThrow())
        }
    }),

    /**
     * Reads a page of lockers. Expired locker reservations are deactivated when reading.
     *
     * @param paging - The paging data.
     *
     * @returns A list of locker objects.
     */
    readPage: defineOperation(lockerContract.readPage, {
        read: false,
        operation: async ({ prisma, params }) => {
            await lockerReservationOperations.internal.deactivateExpiredReservations.internalCall({ prisma, params: {} })

            const { cursor, pageSize } = params.paging.page
            const lockers = await lockersWithReservation(prisma)
                .orderBy(({ id }) => id.asc())
                .with(sorted => cursor && sorted.cursor(cursor))
                .limit(pageSize)
                .all()
            return lockers.map(locker => linked('Locker', locker))
        }
    }),

    /**
     * Moves a locker to another location. Its number stays, since that is what the QR code on the
     * locker points at.
     *
     * @param id - The locker to move.
     * @param data - The building and floor to move it to, which must be an existing location.
     *
     * @returns The updated locker object.
     */
    update: defineOperation(lockerContract.update, {
        read: false,
        operation: ({ prisma, params, data }) => orNotFound(
            prisma8Of(prisma).orm.public.Locker.whereUnique({ id: params.id }).updateFirst({
                building: data.building,
                floor: data.floor,
            })
        )
    }),

    /**
     * Deletes a locker, with the reservations of it that have ended. A locker that is reserved is
     * refused: the reservation has to be ended first, so nobody loses a locker without it showing.
     *
     * @param id - The locker to delete.
     */
    destroy: defineOperation(lockerContract.destroy, {
        read: false,
        transaction: 'RUNS_IN',
        operation: async ({ prisma, params }) => {
            await lockerReservationOperations.internal.deactivateExpiredReservations.internalCall({
                prisma,
                params: { lockerId: params.id },
            })

            const { Locker, LockerReservation } = prisma8Of(prisma).orm.public
            const locker = Locker.whereUnique({ id: params.id }).select('id')
            const { LockerReservation: activeReservations } = await locker
                .include('LockerReservation', reservations => reservations.where({ active: true }).count())
                .firstOrThrow()
            if (activeReservations > 0) {
                throw new ServiceError(
                    'UNPERMITTED CASCADE',
                    'Skapet er reservert. Frigi skapet før det slettes.'
                )
            }

            // A reservation made in the meantime is active, so it is not deleted here, and the
            // locker it points at cannot be deleted either: the transaction then rolls back.
            await LockerReservation.where({ lockerId: params.id, active: false }).deleteAndCount()
            await orNotFound(locker.deleteFirst())
        }
    }),
} as const

function lockersWithReservation(prisma: PrismaPossibleTransaction<false>) {
    return prisma8Of(prisma).orm.public.Locker.include('LockerReservation', reservations => reservations
        .where({ active: true })
        .select('id', 'endDate')
        .include('group', group => group.with(withNameRelations))
        .include('user', user => user.select('id', 'firstname', 'lastname')))
}
