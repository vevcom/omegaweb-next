import '@ow-server-only'
import { cabinBookingCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { cabinBookingOperations } from '@/services/cabin/booking/operations'

export const cabinBookingServerCapabilities = ServerCapabilities.from(cabinBookingCapabilities, {
    ...cabinBookingOperations,
    cmsParagraphs: cabinBookingOperations.contract,
})
