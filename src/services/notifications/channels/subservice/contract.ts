import { notificationChannelDataFieldSchemas, notificationChannelParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const channelId = notificationChannelParamsFieldSchemas.pick({ id: true })
const inChannel = notificationChannelParamsFieldSchemas.pick({ channelId: true })
const newChannel = notificationChannelDataFieldSchemas.pick({
    name: true,
    description: true,
    parentId: true,
    availableMethods: true,
})
const channelFields = notificationChannelDataFieldSchemas.pick({
    name: true,
    description: true,
    parentId: true,
    mailAliasId: true,
    availableMethods: true,
})
const notification = notificationChannelDataFieldSchemas.pick({
    title: true,
    message: true,
    url: true,
    audience: true,
})

/**
 * A notification channel, as the system that owns it implements it: a purpose's system the channels
 * of its purpose it lets users make, change, delete, list and send in, and the owner of a special
 * channel the read of that channel.
 */
export const notificationChannelContract = defineSubContract('notificationChannel', {
    create: {
        data: newChannel,
    },
    readMany: {},
    readSpecial: {},
    update: {
        params: channelId,
        data: channelFields,
    },
    destroy: {
        params: channelId,
    },
    createNotification: {
        params: inChannel,
        data: notification,
    },
})
