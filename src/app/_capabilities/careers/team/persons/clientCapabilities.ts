'use client'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const careersTeamPersonClientCapabilities = ClientCapabilities.from(careersTeamPersonCapabilities)
