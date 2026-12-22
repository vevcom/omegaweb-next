'use client'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const revueGroupClientCapabilities = ClientCapabilities.from(revueGroupCapabilities)
