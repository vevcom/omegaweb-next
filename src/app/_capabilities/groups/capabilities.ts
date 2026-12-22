import { readExpandedGroupsOfAllTypesAction } from './actions'
import { groupContract } from '@/services/groups/contract'
import { defineCapabilities } from '@/services/serviceContract'

export const groupCapabilities = defineCapabilities(groupContract, {
    readExpandedOfAllTypes: readExpandedGroupsOfAllTypesAction,
})
