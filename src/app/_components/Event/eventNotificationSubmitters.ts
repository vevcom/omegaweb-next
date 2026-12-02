'use client'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { CreateNotificationSubSubmitter } from '@/components/Notifications/CreateNotificationForm'

export const EventNotificationSubmitter = CreateNotificationSubSubmitter.implement(
    eventNotificationCapabilities.createNotification,
)
