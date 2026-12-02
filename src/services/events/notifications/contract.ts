import { eventOfChannels } from './schemas'
import { eventAdminLevel } from '@/services/events/auth'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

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
