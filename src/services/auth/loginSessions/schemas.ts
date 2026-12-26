import { z } from 'zod'

export const loginSessionParamsFieldSchemas = z.object({
    sid: z.string().min(1),
    provider: z.enum(['credentials', 'feide', 'company-credentials']),
})

export const loginSessionOwnerSchema = z.union([
    z.object({ userId: z.number().int() }).strict(),
    z.object({ companyUserId: z.number().int() }).strict(),
])
