'use client'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const eventRegistrationClientCapabilities = ClientCapabilities.from(eventRegistrationCapabilities)
