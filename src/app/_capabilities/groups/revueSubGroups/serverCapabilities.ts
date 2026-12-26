import '@ow-server-only'
import { revueSubGroupCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { revueSubGroupOperations } from '@/services/groups/revueSubGroups/operations'

export const revueSubGroupServerCapabilities = ServerCapabilities.from(revueSubGroupCapabilities, {
    ...revueSubGroupOperations,
    groupType: revueSubGroupOperations,
})
