'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { implementManageGroupMembers } from '@/components/Group/ManageGroupMembers'

const manualGroupMemberManagement = implementManageGroupMembers({ capabilities: manualGroupCapabilities.members })

export const ManualGroupManageGroupMembers = manualGroupMemberManagement.ManageGroupMembers
