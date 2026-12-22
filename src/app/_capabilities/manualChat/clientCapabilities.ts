'use client'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const manualChatSpaceClientCapabilities = ClientCapabilities.from(manualChatSpaceCapabilities)
