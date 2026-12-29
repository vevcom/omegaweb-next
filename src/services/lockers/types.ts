import type { lockerOperations } from './operations'

export type LockerWithReservation = Awaited<ReturnType<typeof lockerOperations.readPage.internalCall>>[number]
