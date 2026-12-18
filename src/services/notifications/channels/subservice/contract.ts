import { notificationChannelSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * A notification channel, as the system that owns it implements it: a purpose's system the channels
 * of its purpose it lets users make, change, delete, list and send in, and the owner of a special
 * channel the read of that channel.
 */
export const notificationChannelContract = defineSubContract('notificationChannel', {
    create: {
        data: notificationChannelSchemas.data.create,
    },
    readMany: {},
    readSpecial: {},
    update: {
        params: notificationChannelSchemas.params.update,
        data: notificationChannelSchemas.data.update,
    },
    destroy: {
        params: notificationChannelSchemas.params.destroy,
    },
    createNotification: {
        params: notificationChannelSchemas.params.createNotification,
        data: notificationChannelSchemas.data.createNotification,
    },
})
