import { z } from 'zod'

/** The logins a session comes from, as the NextAuth token names them. */
export const loginProviderSchema = z.enum(['credentials', 'feide', 'company-credentials'])

/** The logins of a user, as opposed to that of a company user. */
export const userLoginProviderSchema = loginProviderSchema.exclude(['company-credentials'])

export const loginSessionParamsFieldSchemas = z.object({
    sid: z.string().min(1),
    provider: loginProviderSchema,
})

export const loginSessionOwnerSchema = z.union([
    z.object({ userId: z.number().int() }).strict(),
    z.object({ companyUserId: z.number().int() }).strict(),
])
