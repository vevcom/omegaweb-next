import { z } from 'zod'

export const bulshitDataFieldSchemas = z.object({
    quote: z.string().min(1, 'Sitatet kan ikke være tomt'),
})

export const bulshitParamsFieldSchemas = z.object({
    id: z.number(),
    timestamp: z.date(),
    bulshitPosterId: z.number(),
})
