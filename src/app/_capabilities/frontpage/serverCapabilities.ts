import '@ow-server-only'
import { frontpageCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { frontpageOperations } from '@/services/frontpage/operations'

export const frontpageServerCapabilities = ServerCapabilities.from(frontpageCapabilities, frontpageOperations)
