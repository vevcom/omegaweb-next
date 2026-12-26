import '@ow-server-only'
import { omegaMembershipGroupCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { omegaMembershipGroupOperations } from '@/services/groups/omegaMembershipGroups/operations'

export const omegaMembershipGroupServerCapabilities = ServerCapabilities.from(omegaMembershipGroupCapabilities, {
    ...omegaMembershipGroupOperations,
    groupType: omegaMembershipGroupOperations,
})
