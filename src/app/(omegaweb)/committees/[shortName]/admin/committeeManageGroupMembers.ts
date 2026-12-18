'use client'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { implementManageGroupMembers } from '@/components/Group/ManageGroupMembers'

const committeeMemberManagement = implementManageGroupMembers({ capabilities: committeeCapabilities.members })

export const CommitteeManageGroupMembers = committeeMemberManagement.ManageGroupMembers
