import type { lockerReservationIncluder } from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export type LockerWithReservation = Prisma.LockerGetPayload<{
    include: typeof lockerReservationIncluder,
}>
