import { z } from 'zod'

export const eventNotificationDataFieldSchemas = z.object({
    name: z.string(),
})

export const eventNotificationParamsFieldSchemas = z.object({
    eventId: z.number(),
    userId: z.number(),
    notificationChannelId: z.number(),
    infoNotificationChannelId: z.number(),
    generalNotificationChannelId: z.number(),
})

export const eventOfChannels = eventNotificationParamsFieldSchemas.pick({ eventId: true })

export const eventChannelIds = eventNotificationParamsFieldSchemas.pick({
    notificationChannelId: true,
    infoNotificationChannelId: true,
    generalNotificationChannelId: true,
})

export const eventAndUser = eventNotificationParamsFieldSchemas.pick({ eventId: true, userId: true })

export const eventChannelsName = eventNotificationDataFieldSchemas.pick({ name: true })
