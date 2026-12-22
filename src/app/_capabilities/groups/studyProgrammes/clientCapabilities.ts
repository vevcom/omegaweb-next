'use client'
import { studyProgrammeCapabilities } from '@/capabilities/groups/studyProgrammes/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const studyProgrammeClientCapabilities = ClientCapabilities.from(studyProgrammeCapabilities)
