'use client'
import { implementSpaceAdmin } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { SpaceNameSubSubmitter } from '@/components/Chat/SpaceAdmin/SpaceSubSubmitters'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'

const manualSpaceAdmin = implementSpaceAdmin({ capabilities: manualChatSpaceCapabilities.chatSpace })

export const ManualSpaceAdmin = manualSpaceAdmin.SpaceAdmin

export const ManualChatSpaceNameSubmitter = SpaceNameSubSubmitter.implement(manualChatSpaceCapabilities.chatSpaceName.update)
