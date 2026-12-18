import { ClassLevel } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const classDataFieldSchemas = z.object({
    level: z.nativeEnum(ClassLevel),
})

export const classParamsFieldSchemas = z.object({
    id: z.number(),
    level: z.nativeEnum(ClassLevel),
    userId: z.number(),
    order: z.number().optional(),
})
