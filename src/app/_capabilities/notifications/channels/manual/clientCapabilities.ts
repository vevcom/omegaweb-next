'use client'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const manualNotificationChannelClientCapabilities = ClientCapabilities.from(manualNotificationChannelCapabilities)
