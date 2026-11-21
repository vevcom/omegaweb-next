import { slotScheduleSetupOf, slotsOrProblem, wholeMinute } from './schedule'
import { z } from 'zod'

const minutes = z.number().int()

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
})

export const eventSlotParamsFieldSchemas = z.object({
    variantId: z.number(),
})
