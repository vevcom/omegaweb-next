import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const valueNotPositive = 'Verdi må være et positivt heltall'

export const dotDataFieldSchemas = z.object({
    value: z.number({ required_error: valueNotPositive })
        .int()
        .min(1, valueNotPositive)
        .max(100, 'Verdi kan ikke være større enn 100')
        .nullable()
        .refine((value): value is number => value !== null, valueNotPositive),
    reason: z.string().max(200, 'Begrunnelse kan ha maks 200 tegn').trim(),
    userId: z.number().int(),
})

export const dotParamsFieldSchemas = z.object({
    id: z.number(),
    accuserId: z.number(),
})

const dataFieldSchemas = dotDataFieldSchemas.extend({
    value: z.coerce.number().int().min(
        1, valueNotPositive
    ).max(
        100, 'Verdi kan ikke være større enn 100'
    ),
    userId: z.coerce.number().int(),
    userIds: Zpn.numberListCheckboxFriendly({ label: 'Brukere' }).refine(
        userIds => userIds.length > 0, 'Velg minst én bruker'
    ),
})

const paramsFieldSchemas = z.object({
    userId: z.coerce.number(),
    accuserId: z.coerce.number(),
    onlyActive: z.boolean().default(false),
})

const accuser = paramsFieldSchemas.pick({
    accuserId: true,
})

export const dotSchemas = {
    data: {
        createInternal: dataFieldSchemas.pick({
            value: true,
            reason: true,
            userId: true,
        }),
        createManyInternal: dataFieldSchemas.pick({
            value: true,
            reason: true,
            userIds: true,
        }),
    },
    params: {
        createInternal: accuser,
        createManyInternal: accuser,
        numberOfActiveDotsForUser: paramsFieldSchemas.pick({
            userId: true,
        }),
        readForUser: paramsFieldSchemas.pick({
            userId: true,
            onlyActive: true,
        }),
    },
}
