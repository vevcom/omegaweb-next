import { z } from 'zod'

export const chatSpaceNotificationDataFieldSchemas = z.object({
    name: z.string(),
})

export const chatSpaceNotificationParamsFieldSchemas = z.object({
    spaceId: z.number(),
    mentionsNotificationChannelId: z.number(),
    allNotificationChannelId: z.number(),
})
