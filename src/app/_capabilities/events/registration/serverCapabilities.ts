import '@ow-server-only'
import { eventRegistrationCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { eventRegistrationOperations } from '@/services/events/registration/operations'

export const eventRegistrationServerCapabilities = ServerCapabilities.from(
    eventRegistrationCapabilities,
    eventRegistrationOperations,
)
