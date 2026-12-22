'use client'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const eventNotificationClientCapabilities = ClientCapabilities.from(eventNotificationCapabilities)
