'use client'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const revueClientCapabilities = ClientCapabilities.from(revueCapabilities)
