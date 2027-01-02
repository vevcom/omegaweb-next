import { z } from 'zod'

export const notificationSubscriptionDataFieldSchemas = z.object({
    email: z.boolean(),
    emailWeekly: z.boolean(),
    push: z.boolean(),
    feed: z.boolean(),
    // Whether the user's own rows for the channels under it are dropped, so those follow this one.
    includeChildren: z.boolean().default(false),
})

export const notificationSubscriptionParamsFieldSchemas = z.object({
    userId: z.number(),
    channelId: z.number(),
    channelIds: z.array(z.number()),
})
