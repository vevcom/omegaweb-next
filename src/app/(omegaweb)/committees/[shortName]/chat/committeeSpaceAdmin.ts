'use client'
import { implementSpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

const committeeSpaceAdmin = implementSpaceAdmin({ capabilities: committeeCapabilities.chatSpace })

export const CommitteeSpaceAdmin = committeeSpaceAdmin.SpaceAdmin
export const CommitteeAddMembersPopUp = committeeSpaceAdmin.AddMembersPopUp
