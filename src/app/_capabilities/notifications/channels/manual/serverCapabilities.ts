import '@ow-server-only'
import { manualNotificationChannelCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { manualNotificationChannelOperations } from '@/services/notifications/channels/manual/operations'

export const manualNotificationChannelServerCapabilities = ServerCapabilities.from(
    manualNotificationChannelCapabilities,
    manualNotificationChannelOperations,
)
