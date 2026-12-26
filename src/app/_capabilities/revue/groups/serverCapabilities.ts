import '@ow-server-only'
import { revueGroupCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { revueGroupOperations } from '@/services/revue/groups/operations'

export const revueGroupServerCapabilities = ServerCapabilities.from(revueGroupCapabilities, revueGroupOperations)
