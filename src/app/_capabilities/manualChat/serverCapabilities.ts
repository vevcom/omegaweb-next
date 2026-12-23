import '@ow-server-only'
import { manualChatSpaceCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { manualChatSpaceOperations } from '@/services/manualChat/operations'

export const manualChatSpaceServerCapabilities = ServerCapabilities.from(
    manualChatSpaceCapabilities,
    manualChatSpaceOperations,
)
