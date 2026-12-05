'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { implementGroupMemberSubmitters } from '@/components/Group/GroupMemberManagementSubmitters'

export const interestGroupMemberSubmitters = implementGroupMemberSubmitters(interestGroupCapabilities.members)
