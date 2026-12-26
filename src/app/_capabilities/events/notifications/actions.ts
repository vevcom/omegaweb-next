'use server'
import { makeAction } from '@/lib/capabilities/makeAction'
import { eventNotificationOperations } from '@/services/events/notifications/operations'

export const createEventNotificationAction = makeAction(eventNotificationOperations.createNotification)
export const createEventPaymentReminderAction = makeAction(eventNotificationOperations.createPaymentReminder)
