import { maxId } from '@/lib/fields/id'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const lockerDataFieldSchemas = z.object({
    building: z.string().trim().min(1),
    floor: z.number({ required_error: 'Etasje må fylles ut' }).int(),
    id: Zpn.requiredNumber(
        z.number({ required_error: 'Skapnummer må fylles ut' }).int().nonnegative().max(maxId),
        'Skapnummer må fylles ut',
    ),
})

export const lockerParamsFieldSchemas = z.object({
    // The number on the locker, which may be 0.
    id: z.number().int().nonnegative().max(maxId),
})
