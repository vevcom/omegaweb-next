import '@ow-server-only'
import { eventSlotCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { eventSlotOperations } from '@/services/events/slots/operations'

export const eventSlotServerCapabilities = ServerCapabilities.from(eventSlotCapabilities, eventSlotOperations)
