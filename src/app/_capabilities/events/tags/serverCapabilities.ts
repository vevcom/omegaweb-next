import '@ow-server-only'
import { eventTagCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { eventTagOperations } from '@/services/events/tags/operations'

export const eventTagServerCapabilities = ServerCapabilities.from(eventTagCapabilities, eventTagOperations)
