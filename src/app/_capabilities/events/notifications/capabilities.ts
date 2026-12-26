import { createEventNotificationAction, createEventPaymentReminderAction } from './actions'
import { eventNotificationContract } from '@/services/events/notifications/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const eventNotificationCapabilities = defineCapabilities(eventNotificationContract, {
    createNotification: createEventNotificationAction,
    createPaymentReminder: createEventPaymentReminderAction,
})
