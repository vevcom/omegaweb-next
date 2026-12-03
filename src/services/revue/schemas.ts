import { revueGroupDataFieldSchemas } from './groups/schemas'
import { Zpn } from '@/lib/fields/zpn'
import { z } from 'zod'

const yearTooEarly = 'Året er for tidlig'

export const revueDataFieldSchemas = z.object({
    year: z.number({ required_error: yearTooEarly })
        .int('Året må være et heltall')
        .min(1900, yearTooEarly)
        .max(2100, 'Året er for sent')
        .nullable()
        .refine((year): year is number => year !== null, yearTooEarly),
    name: z.string().trim().min(2, 'Navnet må ha minst 2 tegn').max(30, 'Navnet kan ha maks 30 tegn'),
    themeBackground: Zpn.hexColor(),
    themePrimary: Zpn.hexColor(),
    themeSecondary: Zpn.hexColor(),
    themeAccent: Zpn.hexColor(),
})

export const revueParamsFieldSchemas = z.object({
    revueId: z.number(),
    year: z.number(),
})

const dataFieldSchemas = revueDataFieldSchemas.extend({
    year: z.coerce.number().int('Året må være et heltall').min(1900, yearTooEarly).max(2100, 'Året er for sent'),
    groups: Zpn.json({ label: 'Grupper', schema: revueGroupDataFieldSchemas.shape.groupsAtOrders }),
})

const revueFields = {
    year: true,
    name: true,
    themeBackground: true,
    themePrimary: true,
    themeSecondary: true,
    themeAccent: true,
} as const

const revueId = revueParamsFieldSchemas.pick({ revueId: true })

export const revueSchemas = {
    data: {
        create: dataFieldSchemas.pick(revueFields).extend({
            groups: dataFieldSchemas.shape.groups.optional(),
        }),
    },
    params: {
        read: revueParamsFieldSchemas.pick({ year: true }),
        article: revueId,
    },
}
