import '@ow-server-only'
import { committeeCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { committeeOperations } from '@/services/groups/committees/operations'
import { committeeChatSpaceOperations } from '@/services/groups/committees/chatSpace'

export const committeeServerCapabilities = ServerCapabilities.from(committeeCapabilities, {
    ...committeeOperations,
    groupType: committeeOperations,
    readChatSpace: committeeChatSpaceOperations.read,
    search: committeeOperations.search(),
})
