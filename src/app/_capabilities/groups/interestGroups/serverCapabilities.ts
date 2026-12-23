import '@ow-server-only'
import { interestGroupCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { interestGroupOperations } from '@/services/groups/interestGroups/operations'

export const interestGroupServerCapabilities = ServerCapabilities.from(interestGroupCapabilities, {
    ...interestGroupOperations,
    cmsParagraphs: interestGroupOperations.generalInfo,
    groupType: interestGroupOperations,
    search: interestGroupOperations.search(),
})
