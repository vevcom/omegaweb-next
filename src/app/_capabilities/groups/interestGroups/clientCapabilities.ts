'use client'
import { interestGroupCapabilities } from '@/capabilities/groups/interestGroups/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const interestGroupClientCapabilities = ClientCapabilities.from(interestGroupCapabilities)
