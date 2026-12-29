import { slotScheduleSetupOf, slotsOrProblem, wholeMinute } from './schedule'
import { issueMessage } from '@/lib/fields/issueMessage'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const minutes = z.number().int()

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
        if (problem) context.addIssue({ code: z.ZodIssueCode.custom, message: issueMessage(problem.message) })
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
