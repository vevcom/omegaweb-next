import '@ow-server-only'
import { omegaOrderCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { omegaOrderOperations } from '@/services/omegaOrder/operations'

export const omegaOrderServerCapabilities = ServerCapabilities.from(omegaOrderCapabilities, omegaOrderOperations)
