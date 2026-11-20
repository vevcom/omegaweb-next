import { eventDataFieldSchemas } from '@/services/events/schemas'
import { z } from 'zod'

const eventNotificationDataFieldSchemas = z.object({
    name: z.string(),
    kind: eventDataFieldSchemas.shape.kind,
})

const eventNotificationParamsFieldSchemas = z.object({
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

export const newEventChannels = eventNotificationDataFieldSchemas.pick({ name: true, kind: true })
