import { Admission } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const admissionDataFieldSchemas = z.object({
    userId: z.number(),
})

export const admissionParamsFieldSchemas = z.object({
    userId: z.number(),
    registeredById: z.number(),
    admission: z.nativeEnum(Admission),
})
