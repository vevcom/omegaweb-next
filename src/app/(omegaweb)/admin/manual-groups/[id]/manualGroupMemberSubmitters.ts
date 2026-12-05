'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { implementGroupMemberSubmitters } from '@/components/Group/GroupMemberManagementSubmitters'

export const manualGroupMemberSubmitters = implementGroupMemberSubmitters(manualGroupCapabilities.members)
