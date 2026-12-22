'use client'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const manualNotificationChannelClientCapabilities = ClientCapabilities.from(manualNotificationChannelCapabilities)
