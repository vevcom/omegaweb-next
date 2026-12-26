import '@ow-server-only'
import { specialNotificationChannelCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { specialNotificationChannelOperations } from '@/services/notifications/channels/special/operations'

export const specialNotificationChannelServerCapabilities = ServerCapabilities.from(
    specialNotificationChannelCapabilities,
    specialNotificationChannelOperations,
)
