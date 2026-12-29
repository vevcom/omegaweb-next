import type { LanguageText } from '@/lib/languages'
import type { slotScheduleSelection } from './constants'
import type { eventSlotDataFieldSchemas, slotPlacingSetupSchema } from './schemas'
import type { ClassLevel, Prisma } from '@/prisma-generated-pn-types'
import type { z } from 'zod'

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

export type SlotScheduleProblem = { field: keyof SlotScheduleSetup, message: LanguageText }

export type Slot = { start: Date, end: Date }

/** A slot as a variant offers it, which is free while no registration holds it. */
export type SlotOfVariant = Slot & { id: number, free: boolean }

/** The slots of a variant with who holds each, as `readBoard` gives them. */
export type SlotBoard = {
    slots: SlotOnBoard[],
    /**
     * The registrations to the variant that hold no slot: those waiting, and any seated by a server of
     * the release before slots.
     */
    withoutSlot: number[],
}

export type SlotOnBoard = Slot & {
    id: number,
    /** Who holds the slot, and whether they have paid for their place, which a placing does not take back. */
    holder: { registrationId: number, name: string, paid: boolean } | null,
}

/** Who holds a slot as the company of the event sees them. A guest has no class or study programme. */
export type SlotHolderForCompany = {
    name: string,
    email: string | null,
    class: ClassLevel | null,
    studyProgrammes: string[],
}

/** A slotted variant as the company of its event sees it: the slots in order with who holds each, and how many wait. */
export type CompanySchedule = {
    slots: (Slot & { id: number, holder: SlotHolderForCompany | null })[],
    waiting: number,
}

/** Where those who hold a slot go when the schedule gives other slots, see `saveSchedule`. */
export type SlotPlacing = z.infer<typeof eventSlotDataFieldSchemas>['placing']

export type SlotPlacingSetup = z.input<typeof slotPlacingSetupSchema>

/**
 * What a change of the slots did to a registration that held one or was removed: the slot it held
 * and the one it holds now, which is none on the waiting list.
 */
export type SlotChange = {
    registrationId: number,
    variantId: number,
    userId: number | null,
    contact: { email: string | null } | null,
    before: Slot | null,
    after: Slot | null,
    removed: boolean,
}
