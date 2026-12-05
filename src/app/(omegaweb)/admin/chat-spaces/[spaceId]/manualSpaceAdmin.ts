'use client'
import { implementSpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import {
    implementChatSpaceNameSubmitters,
    implementChatSpaceSubmitters,
} from '@/components/Chat/SpaceAdmin/SpaceSubSubmitters'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'

const manualSpaceAdmin = implementSpaceAdmin({ capabilities: manualChatSpaceCapabilities.chatSpace })

export const ManualSpaceAdmin = manualSpaceAdmin.SpaceAdmin

export const manualSpaceAdminSubmitters = implementChatSpaceSubmitters(manualChatSpaceCapabilities.chatSpace)

export const manualSpaceNameSubmitters = implementChatSpaceNameSubmitters(manualChatSpaceCapabilities.chatSpaceName)
