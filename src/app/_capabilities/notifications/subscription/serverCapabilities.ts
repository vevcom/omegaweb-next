import '@ow-server-only'
import { notificationSubscriptionCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { notificationSubscriptionOperations } from '@/services/notifications/subscription/operations'

export const notificationSubscriptionServerCapabilities = ServerCapabilities.from(
    notificationSubscriptionCapabilities,
    notificationSubscriptionOperations,
)
