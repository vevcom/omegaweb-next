import '@ow-server-only'
import { omegaquoteCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { omegaquoteOperations } from '@/services/omegaquotes/operations'

export const omegaquoteServerCapabilities = ServerCapabilities.from(omegaquoteCapabilities, omegaquoteOperations)
