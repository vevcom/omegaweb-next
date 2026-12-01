'use client'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { CreateNotificationSubSubmitter } from '@/components/Notifications/CreateNotificationForm'

export const ManualChannelNotificationSubmitter = CreateNotificationSubSubmitter.implement(
    manualNotificationChannelCapabilities.createNotification,
)
