'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const interestGroupClientCapabilities = ClientCapabilities.from(interestGroupCapabilities)
