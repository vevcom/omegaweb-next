import { eventAdminLevel } from '@/services/events/auth'

export const eventNotificationAuth = {
    createNotification: eventAdminLevel,
    createPaymentReminder: eventAdminLevel,
} as const
