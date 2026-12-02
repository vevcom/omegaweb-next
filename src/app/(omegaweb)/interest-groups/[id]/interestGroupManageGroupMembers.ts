'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { implementManageGroupMembers } from '@/components/Group/ManageGroupMembers'

const interestGroupMemberManagement = implementManageGroupMembers({ capabilities: interestGroupCapabilities.members })

export const InterestGroupManageGroupMembers = interestGroupMemberManagement.ManageGroupMembers
