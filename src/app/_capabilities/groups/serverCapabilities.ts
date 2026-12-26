import '@ow-server-only'
import { groupCapabilities } from './capabilities'
import { ServerCapabilities } from '@/lib/capabilities/ServerCapabilities'
import { groupOperations } from '@/services/groups/operations'
import { readExpandedOfAllTypes } from '@/services/groups/readExpandedOfAllTypes'

export const groupServerCapabilities = ServerCapabilities.from(groupCapabilities, {
    readExpandedOfAllTypes,
    readGroupsOfUser: groupOperations.readGroupsOfUser,
})
