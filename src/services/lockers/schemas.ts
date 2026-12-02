import { z } from 'zod'

export const lockerDataFieldSchemas = z.object({
    building: z.string().trim().min(1),
    floor: z.number({ required_error: 'Etasje må fylles ut' }).int(),
    id: z.number({ required_error: 'Skapnummer må fylles ut' }).int().nonnegative()
        .nullable()
        .refine((id): id is number => id !== null, 'Skapnummer må fylles ut'),
})

export const lockerParamsFieldSchemas = z.object({
    id: z.number(),
})
