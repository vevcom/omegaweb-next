import { eventAndUser, eventChannelIds, eventChannelsName, eventOfChannels, newEventChannels } from './schemas'
import { eventAdminLevel } from '@/services/events/auth'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract, defineSubContract } from '@/services/serviceContract'

export const eventNotificationContract = defineContract('eventNotifications', {
    createNotification: notificationChannelContract.createNotification.implement({
        implementationParams: eventOfChannels,
        authorizer: eventAdminLevel,
    }),
    createPaymentReminder: {
        params: eventOfChannels,
        authorizer: eventAdminLevel,
    },
})

export const eventNotificationInternalContract = defineSubContract('eventNotificationsInternal', {
    createChannels: { params: eventOfChannels, data: newEventChannels },
    renameChannels: { params: eventOfChannels, data: eventChannelsName },
    destroyChannels: { params: eventChannelIds },
    subscribeToInfoChannel: { params: eventAndUser },
})
