import { updateNotificationSubscriptionAction } from './actions'
import { notificationSubscriptionContract } from '@/services/notifications/subscription/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const notificationSubscriptionCapabilities = defineCapabilities(notificationSubscriptionContract, {
    update: updateNotificationSubscriptionAction,
})
