import { notificationChannelDataFieldSchemas, notificationChannelParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

const ofPurpose = notificationChannelParamsFieldSchemas.pick({ purpose: true })
const newChannel = notificationChannelDataFieldSchemas.pick({
    name: true,
    description: true,
    parentId: true,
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
        params: notificationChannelParamsFieldSchemas.pick({ id: true }),
        data: notificationChannelDataFieldSchemas.pick({
            name: true,
            description: true,
            parentId: true,
            mailAliasId: true,
            availableMethods: true,
        }),
    },
    destroy: {
        params: notificationChannelParamsFieldSchemas.pick({ id: true }),
    },
    createNotification: {
        params: notificationChannelParamsFieldSchemas.pick({ channelId: true }),
        data: notification,
    },
})

export const notificationChannelInternalContract = defineSubContract('notificationChannelInternal', {
    create: { params: ofPurpose, data: newChannel },
    readMany: { params: ofPurpose },
    forgetUser: { params: notificationChannelParamsFieldSchemas.pick({ userId: true }) },
})

/** What the factories make for each owner, closing over its purpose or its special channel. */
export const notificationChannelOwnerInternalContract = defineSubContract('notificationChannelOwnerInternal', {
    createAsConfigured: {
        data: notificationChannelDataFieldSchemas.pick({ name: true }).extend({
            parentId: notificationChannelDataFieldSchemas.shape.parentId.optional(),
        }),
    },
    generateFromConfig: {},
    read: {},
    createNotification: { data: notification },
})
