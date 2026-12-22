'use client'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const careersTeamClientCapabilities = ClientCapabilities.from(careersTeamCapabilities)
