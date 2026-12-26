import { z } from 'zod'

export const manualChatSpaceDataFieldSchemas = z.object({
    userIds: z.number().array(),
})

export const manualChatSpaceParamsFieldSchemas = z.object({
    spaceId: z.number().min(1),
    userId: z.number().min(1),
})
