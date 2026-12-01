import { z } from 'zod'

export const applicationPeriodDataFieldSchemas = z.object({
    name: z.string().trim().min(2, { message: 'Navnet må være minst 2 tegn.' }),
    startDate: z.date({ required_error: 'Start må fylles ut' }),
    endDate: z.date({ required_error: 'Siste frist for søknader må fylles ut' }),
    endPriorityDate: z.date({ required_error: 'Siste frist for prioritering må fylles ut' }),
    participatingCommitteeIds: z.number().array(),
})

export const applicationPeriodParamsFieldSchemas = z.object({
    name: z.string(),
})

/**
 * The period starts before applications close, and prioritizing closes no earlier than that.
 * Only the pairs that are both given are compared, so a partial update is judged on what it
 * changes alone - the operation compares the merged dates.
 */
export const periodDatesInOrder = ({ startDate, endDate, endPriorityDate }: {
    startDate?: Date,
    endDate?: Date,
    endPriorityDate?: Date,
}) => (
    (!startDate || !endDate || startDate < endDate)
    && (!endDate || !endPriorityDate || endDate <= endPriorityDate)
)

export const periodDatesMessage =
    'Søknadsfristen må være etter starten, og prioriteringsfristen kan ikke være før søknadsfristen.'
