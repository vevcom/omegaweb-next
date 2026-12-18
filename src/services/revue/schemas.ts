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

export const revueSchemas = {
    params: {
        article: revueParamsFieldSchemas.pick({ revueId: true }),
    },
}
