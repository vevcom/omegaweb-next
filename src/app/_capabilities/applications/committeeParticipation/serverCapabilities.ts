import '@ow-server-only'
import { committeeParticipationCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { committeeParticipationOperations } from '@/services/applications/committeeParticipation/operations'

export const committeeParticipationServerCapabilities = ServerCapabilities.from(
    committeeParticipationCapabilities,
    committeeParticipationOperations,
)
