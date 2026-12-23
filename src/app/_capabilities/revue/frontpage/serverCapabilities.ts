import '@ow-server-only'
import { revueFrontpageCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { revueFrontpageOperations } from '@/services/revue/frontpage/operations'

export const revueFrontpageServerCapabilities = ServerCapabilities.from(
    revueFrontpageCapabilities,
    revueFrontpageOperations,
)
