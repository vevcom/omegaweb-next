'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { implementReorderGroupMembersSubmitter } from '@/components/Group/ReorderGroupMembersSubmitter'

export const revueSubGroupReorderMembersSubmitter = implementReorderGroupMembersSubmitter(
    revueSubGroupCapabilities.reorderMembers,
)
