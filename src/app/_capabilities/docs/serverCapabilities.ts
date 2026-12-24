import '@ow-server-only'
import { docsCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { docsOperations } from '@/services/docs/operations'

export const docsServerCapabilities = ServerCapabilities.from(docsCapabilities, docsOperations)
