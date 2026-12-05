'use client'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { implementCreateNotificationSubmitter } from '@/components/Notifications/CreateNotificationForm'

export const manualChannelNotificationSubmitter = implementCreateNotificationSubmitter(
    manualNotificationChannelCapabilities.createNotification,
)
