import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const lockerDataFieldSchemas = z.object({
    building: z.string().trim().min(1),
    floor: z.number({ required_error: 'Etasje må fylles ut' }).int(),
    id: Zpn.requiredNumber(
        z.number({ required_error: 'Skapnummer må fylles ut' }).int().nonnegative(),
        'Skapnummer må fylles ut',
    ),
})

export const lockerParamsFieldSchemas = z.object({
    id: z.number(),
})
