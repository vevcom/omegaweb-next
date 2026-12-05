'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementReorderGroupMembersSubmitter } from '@/components/Group/ReorderGroupMembersSubmitter'

export const committeeReorderMembersSubmitter = implementReorderGroupMembersSubmitter(committeeCapabilities.reorderMembers)
