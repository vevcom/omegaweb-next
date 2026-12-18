import { z } from 'zod'

export const manualGroupDataFieldSchemas = z.object({
    name: z.string().max(32).min(1).trim(),
    shortName: z.string().max(32).min(1).trim(),
})

export const manualGroupParamsFieldSchemas = z.object({
    id: z.number(),
})
