'use client'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const committeeParticipationClientCapabilities = ClientCapabilities.from(committeeParticipationCapabilities)
