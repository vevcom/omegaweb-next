import { defineSeedOperation } from '@/seeder/src/defineSeedOperation'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import type { PrismaClient } from '@/prisma-generated-pn-client'

const buildings = ['G-Blokk', 'Test-Blokk']
const floors = [1, 2, 3]
const LOCKERS_PER_LOCATION = 10
const RESERVATION_COUNT = 10

export const seedDevLockers = defineSeedOperation(async (prisma: PrismaClient) => {
    const { Locker, LockerLocation, LockerReservation, User } = prisma8Of(prisma).orm.public
    const locations = buildings.flatMap(building => floors.map(floor => ({ building, floor })))

    // Read first, since a row that is tried and skipped uses up an id.
    const existingLocations = await LockerLocation.select('building', 'floor').all()
    await LockerLocation.createAndCount(locations.filter(({ building, floor }) => !existingLocations.some(
        existing => existing.building === building && existing.floor === floor
    )))

    // Lockers have no key of their own, so each location is topped up to LOCKERS_PER_LOCATION
    // rather than handed another ten on every run.
    await Promise.all(locations.map(async location => {
        const { existing } = await Locker.where(location).aggregate(aggregate => ({ existing: aggregate.count() }))
        await Locker.createAndCount(
            Array.from({ length: Math.max(LOCKERS_PER_LOCATION - existing, 0) }).map(() => location)
        )
    }))

    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)

    const [lockers, users] = await Promise.all([
        Locker
            .select('id')
            .include('LockerReservation', reservations => reservations.where({ active: true }).count())
            .orderBy(({ id }) => id.asc())
            .limit(RESERVATION_COUNT)
            .all(),
        User.select('id').orderBy(({ id }) => id.asc()).limit(RESERVATION_COUNT).all(),
    ])

    // The first lockers go to the first users, the last of them with no end date. A locker holds
    // at most one active reservation, so one that is already reserved is left as it is.
    await LockerReservation.createAndCount(
        lockers.flatMap((locker, index) => (locker.LockerReservation ? [] : [{
            lockerId: locker.id,
            userId: users[index].id,
            endDate: index === lockers.length - 1 ? null : tomorrow,
        }]))
    )
})
