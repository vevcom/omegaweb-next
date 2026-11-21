import type { slotScheduleSelection } from './constants'
import type { Prisma } from '@/prisma-generated-pn-types'

export type SlotSchedule = Prisma.EventSlotScheduleGetPayload<{ select: typeof slotScheduleSelection }>

/**
 * A schedule as fields of a variant in the setup form, any of which may be emptied. A list variant
 * has them too, so what was typed is there again if it is made slotted again.
 */
export type SlotScheduleSetup = {
    slotsStart?: Date | null,
    /** Whether the start was never set by hand or saved, so that it follows the time of the event until one of them is. */
    slotsStartFollows?: boolean,
    slotMinutes?: number | null,
    breakMinutes?: number | null,
    totalMinutes?: number | null,
    longBreaks?: boolean,
    longBreakEveryMinutes?: number | null,
    longBreakMinutes?: number | null,
}

export type SlotScheduleProblem = { field: keyof SlotScheduleSetup, message: string }

export type Slot = { start: Date, end: Date }

/** A slot as a variant offers it, which is free while no registration holds it. */
export type SlotOfVariant = Slot & { id: number, free: boolean }
