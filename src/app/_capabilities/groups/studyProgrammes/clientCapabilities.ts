'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const studyProgrammeClientCapabilities = ClientCapabilities.from(studyProgrammeCapabilities)
