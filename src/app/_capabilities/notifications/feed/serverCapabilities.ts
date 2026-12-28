import '@ow-server-only'
import { feedCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { feedOperations } from '@/services/notifications/feed/operations'

export const feedServerCapabilities = ServerCapabilities.from(feedCapabilities, feedOperations)
