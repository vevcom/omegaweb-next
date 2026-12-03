'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { implementManageGroupMembers } from '@/components/Group/ManageGroupMembers'

const revueSubGroupMemberManagement = implementManageGroupMembers({ capabilities: revueSubGroupCapabilities.members })

export const RevueSubGroupMemberManagementSubmitters = revueSubGroupMemberManagement.Submitters
export const RevueSubGroupManagedMembers = revueSubGroupMemberManagement.Members
