import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

export const lockerLocationDataFieldSchemas = z.object({
    building: z.string().trim().min(1),
    floor: Zpn.requiredNumber(
        z.number({ required_error: 'Etasje må fylles ut' }).int('Etasje må være et heltall'),
        'Etasje må fylles ut',
    ),
})

export const lockerLocationParamsFieldSchemas = z.object({
    id: z.number(),
})
