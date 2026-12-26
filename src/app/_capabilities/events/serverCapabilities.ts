import '@ow-server-only'
import { eventCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { eventOperations } from '@/services/events/operations'

export const eventServerCapabilities = ServerCapabilities.from(eventCapabilities, {
    ...eventOperations,
    adminVisibility: eventOperations.adminVisibility.readMatrix,
    search: undefined,
})
