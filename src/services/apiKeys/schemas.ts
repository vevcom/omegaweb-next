import { Permission } from '@/prisma-generated-pn/enums'
import { z } from 'zod'

export const apiKeyDataFieldSchemas = z.object({
    name: z.string().min(10, 'Minimum lengde er 10 tegn').max(100, 'Maks lengde er 100 tegn'),
    // A key with none never expires.
    expiresAt: z.date().nullable(),
    active: z.boolean(),
    permissions: z.nativeEnum(Permission).array(),
})

export const apiKeyParamsFieldSchemas = z.object({
    id: z.number(),
    name: z.string(),
    expiresAt: z.date().nullable(),
    active: z.boolean(),
})
