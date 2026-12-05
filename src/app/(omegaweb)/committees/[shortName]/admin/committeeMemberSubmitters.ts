'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementGroupMemberSubmitters } from '@/components/Group/GroupMemberManagementSubmitters'

export const committeeMemberSubmitters = implementGroupMemberSubmitters(committeeCapabilities.members)
