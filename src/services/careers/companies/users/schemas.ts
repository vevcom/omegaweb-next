import { companyUserSearchMinLength } from './constants'
import { searchMaxLength } from '@/services/search/constants'
import { z } from 'zod'

export const companyUserDataFieldSchemas = z.object({
    email: z.string().trim().toLowerCase().email('Ugyldig e-postadresse')
        .max(200, 'Maks lengde er 200 tegn'),
    firstname: z.string().trim().min(1, 'Fornavnet kan ikke være tomt').max(50, 'Maks lengde er 50 tegn'),
    lastname: z.string().trim().min(1, 'Etternavnet kan ikke være tomt').max(50, 'Maks lengde er 50 tegn'),
    admin: z.boolean(),
    active: z.boolean(),
})

export const companyUserParamsFieldSchemas = z.object({
    id: z.number(),
    companyId: z.number(),
    query: z.string().trim().min(companyUserSearchMinLength, `Skriv minst ${companyUserSearchMinLength} tegn`)
        .max(searchMaxLength)
        // A letter may be typed as `a` and a combining ring, and the names are stored with `å`.
        .transform(text => text.normalize('NFC')),
})
