'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { implementGroupMemberSubmitters } from '@/components/Group/GroupMemberManagementSubmitters'

export const revueSubGroupMemberSubmitters = implementGroupMemberSubmitters(revueSubGroupCapabilities.members)
