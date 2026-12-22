'use client'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const committeeParticipationClientCapabilities = ClientCapabilities.from(committeeParticipationCapabilities)
