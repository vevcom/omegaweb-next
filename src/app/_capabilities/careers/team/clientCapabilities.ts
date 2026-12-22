'use client'
import { careersTeamCapabilities } from '@/capabilities/careers/team/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const careersTeamClientCapabilities = ClientCapabilities.from(careersTeamCapabilities)
