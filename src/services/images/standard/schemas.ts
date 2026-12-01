import { StandardImage } from '@/prisma-generated-pn-types'
import { z } from 'zod'

export const standardImageParamsFieldSchemas = z.object({
    standardImage: z.nativeEnum(StandardImage),
})
