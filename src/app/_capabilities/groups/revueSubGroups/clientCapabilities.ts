'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const revueSubGroupClientCapabilities = ClientCapabilities.from(revueSubGroupCapabilities)
