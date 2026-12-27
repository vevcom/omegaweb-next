import { z } from 'zod'

export const companyUserDataFieldSchemas = z.object({
    email: z.string().trim().toLowerCase().email()
        .max(200),
    firstname: z.string().trim().min(1, 'Fornavnet kan ikke være tomt').max(50),
    lastname: z.string().trim().min(1, 'Etternavnet kan ikke være tomt').max(50),
    admin: z.boolean(),
    active: z.boolean(),
})

export const companyUserParamsFieldSchemas = z.object({
    id: z.number(),
    companyId: z.number(),
})
