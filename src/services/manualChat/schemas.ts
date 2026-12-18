import { z } from 'zod'

export const manualChatSpaceDataFieldSchemas = z.object({
    userIds: z.number().array(),
})

export const manualChatSpaceParamsFieldSchemas = z.object({
    spaceId: z.coerce.number().min(1),
    userId: z.coerce.number().min(1),
})
