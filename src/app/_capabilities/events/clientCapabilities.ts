'use client'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const eventClientCapabilities = ClientCapabilities.from(eventCapabilities)
