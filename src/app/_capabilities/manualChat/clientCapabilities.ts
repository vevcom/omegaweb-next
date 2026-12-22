'use client'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const manualChatSpaceClientCapabilities = ClientCapabilities.from(manualChatSpaceCapabilities)
