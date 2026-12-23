import '@ow-server-only'
import { careersFrontpageCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { careersFrontpageOperations } from '@/services/careers/frontpage/operations'

export const careersFrontpageServerCapabilities = ServerCapabilities.from(
    careersFrontpageCapabilities,
    careersFrontpageOperations,
)
