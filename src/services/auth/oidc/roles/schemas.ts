import { SpecialOidcRole } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const oidcRoleDataFieldSchemas = z.object({
    name: z.string().trim().regex(
        /^[A-Z][A-Z0-9_]{0,49}$/,
        'Begynn med en stor bokstav, og bruk bare A til Z, tall og understrek, høyst 50 tegn',
    ),
    description: z.string().trim().min(2).max(300),
    /** A form that asks which group starts with none. */
    groupId: z.number().nullable().transform((groupId, context) => {
        if (groupId !== null) return groupId
        context.addIssue({ code: z.ZodIssueCode.custom, message: 'Velg en gruppe' })
        return z.NEVER
    }),
})

export const oidcRoleParamsFieldSchemas = z.object({
    roleId: z.number(),
    groupId: z.number(),
    serviceId: z.number(),
    userId: z.number(),
    special: z.nativeEnum(SpecialOidcRole).array(),
})
