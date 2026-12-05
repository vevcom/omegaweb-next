'use client'
import { implementSpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { implementChatSpaceSubmitters } from '@/components/Chat/SpaceAdmin/SpaceSubSubmitters'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

const committeeSpaceAdmin = implementSpaceAdmin({ capabilities: committeeCapabilities.chatSpace })

export const CommitteeSpaceAdmin = committeeSpaceAdmin.SpaceAdmin
export const CommitteeAddMembersPopUp = committeeSpaceAdmin.AddMembersPopUp

export const committeeSpaceAdminSubmitters = implementChatSpaceSubmitters(committeeCapabilities.chatSpace)
