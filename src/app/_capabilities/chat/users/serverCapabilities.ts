import '@ow-server-only'
import { chatUserCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { chatUserOperations } from '@/services/chat/users/operations'

export const chatUserServerCapabilities = ServerCapabilities.from(chatUserCapabilities, chatUserOperations)
