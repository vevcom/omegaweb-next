import { z } from 'zod'

export const companyUserAuthDataFieldSchemas = z.object({
    email: z.string().trim().toLowerCase().email('Ugyldig e-postadresse')
        .max(200, 'Maks lengde er 200 tegn'),
    currentPassword: z.string().max(50).optional(),
})

export const companyUserAuthParamsFieldSchemas = z.object({
    id: z.number(),
    // The company user changing it, when it is one, who gives their password to change their own.
    changedByCompanyUserId: z.number().optional(),
})
