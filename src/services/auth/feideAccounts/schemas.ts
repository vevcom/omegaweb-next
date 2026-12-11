import { z } from 'zod'

export const feideAccountDataFieldSchemas = z.object({
    id: z.string(),
    userId: z.number(),
    email: z.string().trim().toLowerCase(),
    expiresAt: z.date(),
    issuedAt: z.date(),
})

export const feideAccountParamsFieldSchemas = z.object({
    feideAccountId: z.string(),
})
