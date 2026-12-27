import { z } from 'zod'

export const manualGroupDataFieldSchemas = z.object({
    name: z.string().trim().min(1).max(32),
    shortName: z.string().trim().min(1).max(32),
})

export const manualGroupParamsFieldSchemas = z.object({
    id: z.number(),
})
