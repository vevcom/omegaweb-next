import '@ow-server-only'
import { manualGroupCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { manualGroupOperations } from '@/services/groups/manualGroups/operations'

export const manualGroupServerCapabilities = ServerCapabilities.from(manualGroupCapabilities, {
    ...manualGroupOperations,
    groupType: manualGroupOperations,
})
