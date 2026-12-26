import '@ow-server-only'
import { eventDeregistrationCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { eventDeregistrationOperations } from '@/services/events/deregistration/operations'

export const eventDeregistrationServerCapabilities = ServerCapabilities.from(
    eventDeregistrationCapabilities,
    eventDeregistrationOperations,
)
