import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const valueNotPositive = 'Verdi må være et positivt heltall'

export const dotDataFieldSchemas = z.object({
    value: Zpn.requiredNumber(
        z.number({ required_error: valueNotPositive })
            .int()
            .min(1, valueNotPositive)
            .max(100, 'Verdi kan ikke være større enn 100'),
        valueNotPositive,
    ),
    reason: z.string().max(200, 'Begrunnelse kan ha maks 200 tegn').trim(),
    userId: z.number().int(),
})

export const dotParamsFieldSchemas = z.object({
    id: z.number(),
    accuserId: z.number(),
    userId: z.coerce.number(),
    onlyActive: z.boolean().default(false),
})

export const dotInternalDataFieldSchemas = dotDataFieldSchemas.extend({
    value: z.coerce.number().int().min(1, valueNotPositive).max(100, 'Verdi kan ikke være større enn 100'),
    userId: z.coerce.number().int(),
    userIds: z.number().array().refine(userIds => userIds.length > 0, 'Velg minst én bruker'),
    // What a dot is given in the name of, appended to its reason, such as the event someone did not show up to.
    reasonContext: z.string().nullable(),
})

export const dotInternalParamsFieldSchemas = dotParamsFieldSchemas.extend({
    accuserId: z.coerce.number(),
})
