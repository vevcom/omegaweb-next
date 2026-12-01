'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { ReorderGroupMembersSubSubmitter } from '@/components/Group/reorderGroupMembersSubSubmitter'

export const RevueSubGroupReorderMembersSubmitter = ReorderGroupMembersSubSubmitter.implement(
    revueSubGroupCapabilities.reorderMembers,
)
