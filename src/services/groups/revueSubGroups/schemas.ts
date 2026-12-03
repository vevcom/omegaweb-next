import { z } from 'zod'

export const revueSubGroupParamsFieldSchemas = z.object({
    id: z.number(),
    groupId: z.number(),
})
