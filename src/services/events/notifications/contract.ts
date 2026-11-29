import { eventNotificationAuth } from './auth'
import { eventNotificationSchemas } from './schemas'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { defineContract } from '@/services/serviceContract'

/**
 * The notifications of an event in the contract form. The others are still written in the form
 * beside it, in `operations.ts` with their rules in `auth.ts`.
 */
export const eventNotificationContract = defineContract('eventNotifications', {
    createNotification: notificationChannelContract.createNotification.implement({
        implementationParams: eventNotificationSchemas.params.createNotification,
        authorizer: eventNotificationAuth.createNotification,
    }),
})
