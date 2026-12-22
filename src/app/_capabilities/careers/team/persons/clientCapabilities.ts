'use client'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const careersTeamPersonClientCapabilities = ClientCapabilities.from(careersTeamPersonCapabilities)
