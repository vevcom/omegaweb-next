import '@ow-server-only'
import { careersTeamCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { careersTeamOperations } from '@/services/careers/team/operations'

export const careersTeamServerCapabilities = ServerCapabilities.from(careersTeamCapabilities, careersTeamOperations)
