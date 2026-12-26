import '@ow-server-only'
import { bulshitCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { bulshitOperations } from '@/services/bulshit/operations'

export const bulshitServerCapabilities = ServerCapabilities.from(bulshitCapabilities, bulshitOperations)
