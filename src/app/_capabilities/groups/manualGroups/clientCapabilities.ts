'use client'
import { manualGroupCapabilities } from '@/capabilities/groups/manualGroups/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const manualGroupClientCapabilities = ClientCapabilities.from(manualGroupCapabilities)
