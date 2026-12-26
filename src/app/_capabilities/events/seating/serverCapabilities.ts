import '@ow-server-only'
import { eventSeatingCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { eventSeatingOperations } from '@/services/events/seating/operations'

export const eventSeatingServerCapabilities = ServerCapabilities.from(eventSeatingCapabilities, eventSeatingOperations)
