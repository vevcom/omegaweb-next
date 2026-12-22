'use client'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const revueGroupClientCapabilities = ClientCapabilities.from(revueGroupCapabilities)
