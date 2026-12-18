'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { ReorderGroupMembersSubSubmitter } from '@/components/Group/reorderGroupMembersSubSubmitter'

export const CommitteeReorderMembersSubmitter = ReorderGroupMembersSubSubmitter.implement(
    committeeCapabilities.reorderMembers,
)
