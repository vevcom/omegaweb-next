import '@ow-server-only'
import { ombulCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { ombulOperations } from '@/services/ombul/operations'

export const ombulServerCapabilities = ServerCapabilities.from(ombulCapabilities, ombulOperations)
