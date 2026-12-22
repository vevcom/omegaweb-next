'use client'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const revueSubGroupClientCapabilities = ClientCapabilities.from(revueSubGroupCapabilities)
