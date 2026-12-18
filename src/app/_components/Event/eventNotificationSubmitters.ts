'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { CreateNotificationSubSubmitter } from '@/components/Notifications/CreateNotificationForm'

export const EventNotificationSubmitter = CreateNotificationSubSubmitter.implement(
    eventNotificationCapabilities.createNotification,
)

export const {
    Submitter: EventPaymentReminderSubmitter,
    Result: EventPaymentReminderResult,
} = Form.Submitter({
    capability: eventNotificationCapabilities.createPaymentReminder,
})
