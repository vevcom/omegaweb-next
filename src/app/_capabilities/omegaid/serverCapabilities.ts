import '@ow-server-only'
import { omegaIdCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { omegaIdOperations } from '@/services/omegaid/operations'

export const omegaIdServerCapabilities = ServerCapabilities.from(omegaIdCapabilities, omegaIdOperations)
