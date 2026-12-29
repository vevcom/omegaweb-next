import { slotScheduleSetupOf, slotsOrProblem, wholeMinute } from './schedule'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const minutes = z.number().int()

const typedMinutes = z.number({ invalid_type_error: 'Minuttene må være et tall' }).nullish()

const placements = z.array(z.object({
    registrationId: z.number().int(),
    slotStart: Zpn.date({ label: 'Ny tidsluke' }).nullable(),
}))

export const eventSlotDataFieldSchemas = z.object({
    // Its limits and the slots it gives are judged whole, by `slotsOrProblem`, as the setup form judges them.
    schedule: z.object({
        start: z.date().transform(wholeMinute),
        slotMinutes: minutes,
        breakMinutes: minutes,
        totalMinutes: minutes,
        longBreakEveryMinutes: minutes.nullable(),
        longBreakMinutes: minutes.nullable(),
    }).superRefine((schedule, context) => {
        const { problem } = slotsOrProblem(slotScheduleSetupOf(schedule))
        if (problem) context.addIssue({ code: z.ZodIssueCode.custom, message: problem.message })
    }).nullable(),
    // Where those who hold a slot go when the schedule gives other slots: each to a new slot, named
    // by its start, or to the waiting list, or everyone registered is removed. See `saveSchedule`.
    placing: z.discriminatedUnion('removeEveryone', [
        // The registrations of the variant as the form knew them, so that no one who came since is removed.
        z.object({ removeEveryone: z.literal(true), registrationIds: z.array(z.number().int()) }),
        z.object({ removeEveryone: z.literal(false), placements }),
    ]).nullable().default(null),
})

/**
 * A schedule as fields of a variant in the setup form, any of which may be emptied. A list variant
 * has them too, so what was typed is there again if it is made slotted again.
 */
export const slotScheduleSetupSchema = z.object({
    slotsStart: Zpn.anyDate({ label: 'Første tidsluke' }),
    // Whether the start was never set by hand or saved, so that it follows the time of the event until one of them is.
    slotsStartFollows: z.boolean().optional(),
    slotMinutes: typedMinutes,
    breakMinutes: typedMinutes,
    totalMinutes: typedMinutes,
    longBreaks: z.boolean().default(false),
    longBreakEveryMinutes: typedMinutes,
    longBreakMinutes: typedMinutes,
})

/**
 * The placing as the setup form holds it: what the administrator chose, which is kept while the
 * schedule is changed further, and the placing it comes to with the slots the schedule gives now,
 * which is what the save takes. Null while no one has to be placed.
 */
export const slotPlacingSetupSchema = z.object({
    removeEveryone: z.boolean(),
    chosen: placements,
    placing: eventSlotDataFieldSchemas.shape.placing,
})

export const eventSlotParamsFieldSchemas = z.object({
    variantId: z.number(),
})
