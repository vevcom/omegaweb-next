'use client'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const eventNotificationClientCapabilities = ClientCapabilities.from(eventNotificationCapabilities)
