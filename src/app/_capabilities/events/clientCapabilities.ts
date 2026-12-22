'use client'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const eventClientCapabilities = ClientCapabilities.from(eventCapabilities)
