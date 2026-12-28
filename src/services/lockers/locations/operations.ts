import '@ow-server-only'
import { lockerLocationContract } from './contract'
import { orNotFound } from '@/prisma/prisma8/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { defineOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'

export const lockerLocationOperations = {
    /**
     * Creates a new locker location.
     *
     * @param data - Building and floor of the locker location.
     *
     * @returns The newly created locker location object.
     */
    create: defineOperation(lockerLocationContract.create, {
        read: false,
        operation: async ({ prisma, data }) => prisma8Of(prisma).orm.public.LockerLocation.create({
            building: data.building,
            floor: data.floor,
        })
    }),

    /**
     * Reads all locker locations, with how many lockers each holds.
     *
     * @returns All locker location objects.
     */
    readAll: defineOperation(lockerLocationContract.readAll, {
        read: true,
        operation: async ({ prisma }) => prisma8Of(prisma).orm.public.LockerLocation
            .include('lockers', lockers => lockers.count())
            .all()
    }),

    /**
     * Renames a locker location. Its lockers point at the location by building and floor, and the
     * database carries the new ones over to them.
     *
     * @param id - The location to rename.
     * @param data - The new building and floor.
     *
     * @returns The updated locker location object.
     */
    update: defineOperation(lockerLocationContract.update, {
        read: false,
        operation: async ({ prisma, params, data }) => orNotFound(
            await prisma8Of(prisma).orm.public.LockerLocation.whereUnique({ id: params.id }).updateFirst({
                building: data.building,
                floor: data.floor,
            })
        )
    }),

    /**
     * Deletes a locker location. A location that still holds lockers is refused, since the lockers
     * would be left with nowhere to be; the database refuses it too, should a locker be created there
     * in the meantime.
     *
     * @param id - The location to delete.
     */
    destroy: defineOperation(lockerLocationContract.destroy, {
        read: false,
        operation: async ({ prisma, params }) => {
            const location = prisma8Of(prisma).orm.public.LockerLocation.whereUnique({ id: params.id })
            const { building, floor, lockers } = await location.include('lockers', held => held.count()).firstOrThrow()
            if (lockers > 0) {
                throw new ServiceError(
                    'UNPERMITTED CASCADE',
                    `${building} ${floor}. etasje har ${lockers} skap. ` +
                    'Slett skapene før lokasjonen.'
                )
            }

            orNotFound(await location.deleteFirst())
        }
    }),
} as const
