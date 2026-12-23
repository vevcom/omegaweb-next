import '@ow-server-only'
import { careersTeamPersonCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { careersTeamPersonOperations } from '@/services/careers/team/persons/operations'

export const careersTeamPersonServerCapabilities = ServerCapabilities.from(
    careersTeamPersonCapabilities,
    careersTeamPersonOperations,
)
