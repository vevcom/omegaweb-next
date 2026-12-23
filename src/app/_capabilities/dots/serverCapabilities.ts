import '@ow-server-only'
import { dotCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { dotOperations } from '@/services/dots/operations'

export const dotServerCapabilities = ServerCapabilities.from(dotCapabilities, dotOperations)
