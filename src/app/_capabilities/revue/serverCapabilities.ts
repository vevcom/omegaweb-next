import '@ow-server-only'
import { revueCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { revueOperations } from '@/services/revue/operations'

export const revueServerCapabilities = ServerCapabilities.from(revueCapabilities, revueOperations)
