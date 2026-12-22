'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const manualGroupClientCapabilities = ClientCapabilities.from(manualGroupCapabilities)
